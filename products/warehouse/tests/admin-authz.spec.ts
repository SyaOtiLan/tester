/**
 * warehouse — admin authorization boundary (WH-API-075).
 *
 * A JWT whose wallet address is NOT in the server's AdminAddresses allowlist
 * must be rejected by the admin middleware with 403 Forbidden.
 *
 * Requires:
 *   - WAREHOUSE_WEBDAV_URL  (backend API origin, e.g. http://localhost:6065)
 */
import { localizedTitle } from '../../../shared/title';
import { test, expect, envFor } from '../fixtures';
import { Wallet } from 'ethers';
import { loginWithWallet, authedRequest } from '../helpers/auth';

function apiBase(): string | undefined {
  return envFor('warehouse')['WAREHOUSE_WEBDAV_URL'];
}

test(localizedTitle("【管理员用户管理 / API】 WH-API-075 非管理员访问 admin 接口返回 403", "WH-API-075 non-admin JWT is forbidden on admin users/list (403)"), async () => {
  test.skip(!apiBase(), 'WAREHOUSE_WEBDAV_URL not configured');

  const tokens = await loginWithWallet(apiBase()!, Wallet.createRandom().privateKey);
  const ctx = await authedRequest(apiBase()!, tokens.token);
  try {
    const res = await ctx.get('/api/v1/admin/users/list');
    expect(res.status()).toBe(403);
  } finally {
    await ctx.dispose();
  }
});
