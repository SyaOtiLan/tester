/**
 * Router — administrator user-detail UI smoke for payment records.
 *
 * The user-detail route is admin-only. Authenticate with the configured root
 * wallet, open the administrator's own detail page, and mount the payment
 * records tab. This covers the React render path that is not reached by the
 * public service-pricing UI test.
 *
 * The assertion watches uncaught page exceptions as well as the rendered
 * records table. A successful API response alone would not catch a render
 * crash such as a temporal-dead-zone ReferenceError in the table component.
 * Requires ROUTER_ADMIN_PRIVATE_KEY.
 */
import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor, envFor } from '../fixtures';
import { seedWalletSession } from '../helpers/session';

test(localizedTitle(
  'RT-UI-034 【管理后台 UI】 管理员用户详情的支付记录标签正常渲染且无页面异常',
  'RT-UI-034 【Admin UI】 payment records render on user detail without page errors',
), async ({ page, baseURL, recorder }) => {
  test.skip(!baseURLFor('router'), 'ROUTER_BASE_URL not configured');
  const adminPrivateKey = envFor('router')['ROUTER_ADMIN_PRIVATE_KEY'];
  test.skip(!adminPrivateKey, 'ROUTER_ADMIN_PRIVATE_KEY not configured');

  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto(baseURL!, { waitUntil: 'domcontentloaded' });
  const session = await seedWalletSession(page, baseURL!, adminPrivateKey!);
  expect(Number(session.user.role ?? 0)).toBeGreaterThanOrEqual(10);

  await page.goto(`${baseURL}/admin/user/detail/${encodeURIComponent(session.userId)}`, {
    waitUntil: 'domcontentloaded',
  });
  await expect(page.getByRole('tab', { name: /支付记录|Payment Records/ })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole('tab', { name: /支付记录|Payment Records/ }).click();

  await expect(page.locator('.router-list-table').first()).toBeVisible({ timeout: 15_000 });
  expect(pageErrors, 'user detail and payment records should not throw browser exceptions').toEqual([]);
  await recorder.step(page, '管理员用户详情 · 支付记录列表');
});
