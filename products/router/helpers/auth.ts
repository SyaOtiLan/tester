/**
 * Router auth helpers.
 *
 * Router uses a custom (non-EIP-4361) challenge format. The login flow:
 *   POST /api/v1/public/common/auth/challenge  →  { data: { message, nonce, ... } }
 *   POST /api/v1/public/common/auth/verify     →  { data: { token, user: {...} } }
 *
 * The verifier accepts any case for the address field; we use lowercase.
 */
import { request } from '@playwright/test';
import { createHash } from 'node:crypto';
import { mkdir, open, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Wallet } from 'ethers';
import { envFor } from '../../../shared/env';

export interface RouterTokens {
  token: string;
  userId: string;
  address: string;
  expiresAt: number;
}

// Challenge/verify is guarded by Router's per-IP critical rate limit. The test
// suite uses one wallet for many independent cases, so share a still-valid JWT
// and coalesce simultaneous acquisitions instead of re-authenticating every
// test. The cache is process-local and naturally resets between test runs.
const tokenCache = new Map<string, RouterTokens>();
const tokenRequests = new Map<string, Promise<RouterTokens>>();

interface RouterAuthCacheFile {
  version: 1;
  tokens: Record<string, RouterTokens>;
}

function tokenCacheKey(baseURL: string, privateKey: string): string {
  return `${baseURL.replace(/\/$/, '')}|${privateKey.toLowerCase()}`;
}

function cachedToken(key: string): RouterTokens | undefined {
  const value = tokenCache.get(key);
  // Leave a small renewal window so a long-running test never starts with a
  // token that expires during its request sequence.
  if (value && value.expiresAt > Math.floor(Date.now() / 1000) + 60) {
    return value;
  }
  if (value) tokenCache.delete(key);
  return undefined;
}

function persistedTokenKey(baseURL: string, address: string): string {
  return createHash('sha256')
    .update(`${baseURL.replace(/\/$/, '')}|${address.toLowerCase()}`)
    .digest('hex');
}

async function readPersistedToken(key: string): Promise<RouterTokens | undefined> {
  const cachePath = process.env.ROUTER_TEST_AUTH_CACHE_PATH?.trim();
  if (!cachePath) return undefined;

  try {
    const cache = JSON.parse(await readFile(cachePath, 'utf8')) as Partial<RouterAuthCacheFile>;
    const value = cache.tokens?.[key];
    if (
      value &&
      typeof value.token === 'string' &&
      typeof value.userId === 'string' &&
      typeof value.address === 'string' &&
      typeof value.expiresAt === 'number' &&
      value.expiresAt > Math.floor(Date.now() / 1000) + 60
    ) {
      return value;
    }
  } catch {
    // A missing or stale cache is equivalent to no cached token.
  }
  return undefined;
}

async function writePersistedToken(key: string, value: RouterTokens): Promise<void> {
  const cachePath = process.env.ROUTER_TEST_AUTH_CACHE_PATH?.trim();
  if (!cachePath) return;

  let cache: RouterAuthCacheFile = { version: 1, tokens: {} };
  try {
    const existing = JSON.parse(await readFile(cachePath, 'utf8')) as Partial<RouterAuthCacheFile>;
    if (existing.version === 1 && existing.tokens) {
      cache = { version: 1, tokens: existing.tokens };
    }
  } catch {
    // Replace an absent or invalid cache with a fresh versioned file.
  }

  cache.tokens[key] = value;
  await mkdir(dirname(cachePath), { recursive: true, mode: 0o700 });
  const temporaryPath = `${cachePath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporaryPath, JSON.stringify(cache), { mode: 0o600 });
  await rename(temporaryPath, cachePath);
}

async function loginWithBatchCache(
  baseURL: string,
  privateKey: string,
  key: string,
): Promise<RouterTokens> {
  const cachePath = process.env.ROUTER_TEST_AUTH_CACHE_PATH?.trim();
  if (!cachePath) return loginWithWalletFresh(baseURL, privateKey);

  await mkdir(dirname(cachePath), { recursive: true, mode: 0o700 });
  const lockPath = `${cachePath}.lock`;
  let lock;
  const deadline = Date.now() + 30_000;

  while (!lock && Date.now() < deadline) {
    const cached = await readPersistedToken(key);
    if (cached) return cached;

    try {
      lock = await open(lockPath, 'wx', 0o600);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      try {
        const lockInfo = await stat(lockPath);
        if (Date.now() - lockInfo.mtimeMs > 120_000) await unlink(lockPath);
      } catch {
        // The lock may have been released while checking its age.
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  if (!lock) throw new Error('Timed out waiting for the shared Router auth cache lock');

  try {
    const cached = await readPersistedToken(key);
    if (cached) return cached;

    const tokens = await loginWithWalletFresh(baseURL, privateKey);
    await writePersistedToken(key, tokens);
    return tokens;
  } finally {
    await lock.close();
    await unlink(lockPath).catch(() => {});
  }
}

export async function loginWithWallet(baseURL: string, privateKey: string): Promise<RouterTokens> {
  const cacheKey = tokenCacheKey(baseURL, privateKey);
  const cached = cachedToken(cacheKey);
  if (cached) return cached;

  const pending = tokenRequests.get(cacheKey);
  if (pending) return pending;

  const address = new Wallet(privateKey).address.toLowerCase();
  const persistedKey = persistedTokenKey(baseURL, address);
  const requestPromise = loginWithBatchCache(baseURL, privateKey, persistedKey);
  tokenRequests.set(cacheKey, requestPromise);
  try {
    const tokens = await requestPromise;
    tokenCache.set(cacheKey, tokens);
    return tokens;
  } finally {
    tokenRequests.delete(cacheKey);
  }
}

async function loginWithWalletFresh(baseURL: string, privateKey: string): Promise<RouterTokens> {
  const wallet = new Wallet(privateKey);
  const address = wallet.address.toLowerCase();

  const ctx = await request.newContext({ baseURL });
  try {
    // The router nonce store keeps exactly one nonce per address (GetWalletNonce),
    // so when several tests log in concurrently with the same wallet a parallel
    // challenge can clobber this attempt's nonce before verify consumes it,
    // yielding "nonce 无效或已过期". Retry the whole challenge→sign→verify a few
    // times with jitter to ride out that documented single-slot race.
    let lastErr = '';
    for (let attempt = 0; attempt < 6; attempt++) {
      const cRes = await ctx.post('/api/v1/public/common/auth/challenge', {
        data: { address },
      });
      if (cRes.status() !== 200) {
        throw new Error(`challenge failed: ${cRes.status()} ${await cRes.text()}`);
      }
      const cBody = (await cRes.json()) as {
        data: { message: string; nonce: string };
      };
      const signature = await wallet.signMessage(cBody.data.message);

      const vRes = await ctx.post('/api/v1/public/common/auth/verify', {
        data: {
          address,
          signature,
          nonce: cBody.data.nonce,
          message: cBody.data.message,
        },
      });
      const vText = await vRes.text();
      if (vRes.status() !== 200) {
        throw new Error(`verify failed: ${vRes.status()} ${vText}`);
      }
      const vBody = JSON.parse(vText) as {
        success?: boolean;
        message?: string;
        data: {
          token: string;
          user: { id: string };
          expires_at: string;
        } | null;
      };
      if (vBody.data) {
        return {
          token: vBody.data.token,
          userId: vBody.data.user.id,
          address,
          expiresAt: Math.floor(new Date(vBody.data.expires_at).getTime() / 1000),
        };
      }
      lastErr = vText;
      // Only the nonce race is transient; anything else is a hard failure.
      if (!(vBody.message ?? '').includes('nonce')) {
        throw new Error(`verify returned null data: ${vText}`);
      }
      await new Promise((r) => setTimeout(r, 50 + Math.floor(Math.random() * 150)));
    }
    throw new Error(`verify kept failing on nonce race: ${lastErr}`);
  } finally {
    await ctx.dispose();
  }
}

export async function acquireRouterToken(baseURL: string): Promise<RouterTokens> {
  const env = envFor('router');
  if (!env['ROUTER_WALLET_PRIVATE_KEY']) {
    throw new Error('ROUTER_WALLET_PRIVATE_KEY is required to acquire a router JWT');
  }
  return loginWithWallet(baseURL, env['ROUTER_WALLET_PRIVATE_KEY']!);
}

/**
 * Acquire a JWT for the admin/root wallet (`ROUTER_ADMIN_PRIVATE_KEY`).
 *
 * The wallet whose address is listed in the router deployment's
 * `bootstrap.root_wallet_address` logs in as `RoleRootUser` (100), which
 * satisfies both `AdminAuth` (≥10) and `RootAuth` (100). Admin-only channel /
 * provider endpoints under `/api/v1/admin/*` require this token — the ordinary
 * `ROUTER_WALLET_PRIVATE_KEY` account is a `RoleCommonUser` and is rejected
 * with `{success:false, message:"无权进行此操作，权限不足"}`.
 */
export async function acquireAdminToken(baseURL: string): Promise<RouterTokens> {
  const env = envFor('router');
  if (!env['ROUTER_ADMIN_PRIVATE_KEY']) {
    throw new Error('ROUTER_ADMIN_PRIVATE_KEY is required to acquire a router admin JWT');
  }
  return loginWithWallet(baseURL, env['ROUTER_ADMIN_PRIVATE_KEY']!);
}
