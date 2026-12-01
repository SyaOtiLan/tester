import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor, envFor } from '../fixtures';
import { newSiweIdentity } from '../helpers/auth';
import { seedSession } from '../helpers/session';

const webURL = () => envFor('social')['SOCIAL_WEB_URL'];
const identityURL = () => envFor('social')['SOCIAL_IDENTITY_URL'];

test(localizedTitle("【登录与服务探活 / API】 前端服务器返回应用页面", "Social web server responds with the app page"), async ({ request }) => {
  test.skip(!webURL(), 'SOCIAL_WEB_URL not configured');
  const home = await request.get(webURL()!);
  expect(home.ok()).toBe(true);
  expect(home.headers()['content-type']).toContain('text/html');
  expect(await home.text()).toMatch(/<div[^>]+id=["']app["']/i);
});

test(localizedTitle("【登录与服务探活 / E2E】 刷新聊天页保留登录状态", "Social retains the signed-in session across reload"), async ({ page }) => {
  const platform = baseURLFor('social');
  test.skip(!webURL() || !platform || !identityURL(), 'Social web, platform and identity services required');
  const user = await newSiweIdentity(platform!, identityURL()!);
  await seedSession(page, user.login);
  await page.goto(`${webURL()}/#/home/chat`);
  const navigation = page.locator('.navi-bar');
  await expect(navigation).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await expect(navigation).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/#\/home\/chat$/);
});
