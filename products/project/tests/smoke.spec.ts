/**
 * project — YeYing / DooTask task manager.
 *
 * Env vars consumed:
 *   - PROJECT_BASE_URL (default http://localhost:20833)
 */
import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor } from '../fixtures';
import { seedUiSession } from '../helpers/session';

test(localizedTitle("【登录、仪表盘与导航 / UI】 登录页面呈现", "login page renders"), async ({ page }) => {
  test.skip(!baseURLFor('project'), 'PROJECT_BASE_URL not configured');
  await page.goto('/');
  // Wait for the login view to mount (the "邮箱密码登录" toggle is a concrete
  // element of it) before reading text — bare `load` fires on the empty shell.
  await page
    .getByRole('button', { name: /邮箱密码登录/ })
    .waitFor({ state: 'visible', timeout: 15_000 });
  const body = await page.locator('body').innerText();
  expect(body.length).toBeGreaterThan(0);
});

test(localizedTitle("【登录、仪表盘与导航 / UI】 登录页面公开用户名字段", "login page exposes a username field"), async ({ page }) => {
  test.skip(!baseURLFor('project'), 'PROJECT_BASE_URL not configured');
  await page.goto('/');
  // DooTask now serves the shared IM SPA: `/` redirects to `/#/login`, which
  // defaults to wallet login. The email/password inputs are revealed only
  // after clicking the "邮箱密码登录" toggle.
  const emailPasswordToggle = page.getByRole('button', { name: /邮箱密码登录/ });
  await emailPasswordToggle.waitFor({ state: 'visible', timeout: 15_000 });
  await emailPasswordToggle.click();
  const candidates = page.locator(
    'input[type="text"], input[type="email"], input[name="email" i], input[name="account" i]',
  );
  await expect(candidates.first()).toBeVisible();
});

test(localizedTitle("【登录、仪表盘与导航 / E2E】 刷新仪表板保留登录状态", "dashboard retains the signed-in session after reload"), async ({ page }) => {
  const baseURL = baseURLFor('project');
  test.skip(!baseURL, 'PROJECT_BASE_URL not configured');
  await seedUiSession(page, baseURL!);
  const taskStats = page.getByText('以下是你当前的任务统计数据');
  await expect(taskStats).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await expect(taskStats).toBeVisible({ timeout: 20_000 });
});

test(localizedTitle("【登录、仪表盘与导航 / API】 首页返回应用页面", "home responds with an HTML document"), async ({ request }) => {
  test.skip(!baseURLFor('project'), 'PROJECT_BASE_URL not configured');
  const root = await request.get('/');
  expect(root.ok()).toBe(true);
  expect(root.headers()['content-type']).toContain('text/html');
  expect(await root.text()).toContain('<script');
});
