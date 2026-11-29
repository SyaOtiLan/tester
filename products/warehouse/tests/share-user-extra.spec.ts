/**
 * warehouse — directed-share extras (WH-API-048, WH-API-053).
 *
 *   - WH-API-048: share a test-owned file with a fresh wallet, then re-share
 *     the received resource and download its content anonymously.
 *   - WH-API-053 audiences: GET /share/user/audiences?shareId=<id> returns the
 *     audience list of a directed share (the wallets/users it targets). We
 *     create a directed share to the wallet identity and assert its address is
 *     listed.
 *
 * Requires:
 *   - WAREHOUSE_WEBDAV_URL
 *   - WAREHOUSE_WALLET_PRIVATE_KEY (audience for WH-API-053)
 *   - one working owner credential for acquireToken()
 *
 * Source: share_user.go HandleAudiences (?shareId=, {items:[{type,targetWallet,
 * ...}]}); share.go HandleCreateFromResource ({resourceId, relativePath} →
 * public-share item).
 */
import { Wallet } from 'ethers';
import { localizedTitle } from '../../../shared/title';
import { test, expect, envFor } from '../fixtures';
import { acquireToken, loginWithWallet, authedRequest } from '../helpers/auth';
import { createDirectedShare, putOwnedFile, revokePublicShare, revokeDirectedShare } from '../helpers/share';

function apiBase(): string | undefined {
  return envFor('warehouse')['WAREHOUSE_WEBDAV_URL'];
}
function targetKey(): string | undefined {
  return envFor('warehouse')['WAREHOUSE_WALLET_PRIVATE_KEY'];
}
function hasOwnerCredential(): boolean {
  const env = envFor('warehouse');
  return Boolean(
    env['WAREHOUSE_AUTH_TOKEN'] ||
      (env['WAREHOUSE_USER'] && env['WAREHOUSE_PASS']) ||
      env['WAREHOUSE_WALLET_PRIVATE_KEY'],
  );
}

test(localizedTitle("【公开分享 / API】 WH-API-048 从收到的资源二次分享", "WH-API-048 re-share a file from a received resource"), async ({ request }) => {
  test.skip(!apiBase(), 'WAREHOUSE_WEBDAV_URL not configured');
  test.skip(!hasOwnerCredential(), 'no warehouse owner credential configured');
  const owner = await acquireToken(apiBase()!);
  const audience = await loginWithWallet(apiBase()!, Wallet.createRandom().privateKey);
  const ctx = await authedRequest(apiBase()!, audience.token);
  const ownerCtx = await authedRequest(apiBase()!, owner.token);
  const name = `e2e-reshare-${Date.now()}.txt`;
  let directedID = '';
  let publicToken = '';
  try {
    const path = await putOwnedFile(apiBase()!, owner.token, name, name);
    directedID = (await createDirectedShare(apiBase()!, owner.token, {
      path, targetAddresses: [audience.address], permissions: ['read'],
    })).id;
    const recvRes = await ctx.get('/api/v1/public/share/user/received');
    expect(recvRes.status()).toBe(200);
    const received = (await recvRes.json()) as {
      items: Array<{ resourceId: string; name: string }>;
    };

    const resource = received.items.find((item) => item.name === name);
    expect(resource).toBeDefined();
    const create = await ctx.post('/api/v1/public/share/create-from-resource', {
      data: { resourceId: resource!.resourceId, relativePath: '', mode: 'download', expiresValue: 1, expiresUnit: 'day' },
    });
    expect(create.status()).toBe(200);
    const share = (await create.json()) as { token: string; url: string; name: string };
    publicToken = share.token;
    expect(share.name).toBe(name);
    expect(publicToken).toBeTruthy();
    expect(share.url).toContain(share.token);
    const download = await request.get(new URL(`/api/v1/public/share/${publicToken}/${name}`, apiBase()).href);
    expect(download.status()).toBe(200);
    expect(await download.text()).toBe(name);
  } finally {
    if (publicToken) await revokePublicShare(apiBase()!, audience.token, publicToken);
    if (directedID) await revokeDirectedShare(apiBase()!, owner.token, directedID);
    await ownerCtx.delete(`/dav/${name}`);
    await ownerCtx.dispose();
    await ctx.dispose();
  }
});

test(localizedTitle("【定向分享(给指定用户) / API】 WH-API-053 受众列表 audiences", "WH-API-053 audiences lists the targets of a directed share"), async () => {
  test.skip(!apiBase(), 'WAREHOUSE_WEBDAV_URL not configured');
  test.skip(!hasOwnerCredential(), 'no warehouse owner credential configured');
  test.skip(!targetKey(), 'WAREHOUSE_WALLET_PRIVATE_KEY (target audience) not configured');

  const stamp = Date.now();
  const ownerToken = (await acquireToken(apiBase()!)).token;
  const target = await loginWithWallet(apiBase()!, targetKey()!);
  const path = await putOwnedFile(apiBase()!, ownerToken, `e2e-aud-${stamp}.txt`, `aud-${stamp}`);
  const share = await createDirectedShare(apiBase()!, ownerToken, {
    path,
    targetAddresses: [target.address],
    permissions: ['read'],
    expiresValue: 1,
    expiresUnit: 'day',
  });

  const ctx = await authedRequest(apiBase()!, ownerToken);
  try {
    const res = await ctx.get(
      `/api/v1/public/share/user/audiences?shareId=${encodeURIComponent(share.id)}`,
    );
    expect(res.status()).toBe(200);
    const body = (await res.json()) as {
      items: Array<{ type?: string; targetWallet?: string }>;
    };
    expect(Array.isArray(body.items)).toBe(true);
    expect(body.items.length).toBeGreaterThanOrEqual(1);
    const wallets = body.items.map((i) => (i.targetWallet ?? '').toLowerCase());
    expect(wallets).toContain(target.address.toLowerCase());
  } finally {
    await revokeDirectedShare(apiBase()!, ownerToken, share.id).catch(() => undefined);
    await ctx.dispose();
  }
});
