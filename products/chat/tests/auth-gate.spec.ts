/**
 * chat — auth / login gate (CH-008..CH-015).
 *
 * Login is a REAL wallet-SIWE (UCAN) flow driven through the app's own auth
 * page with an injected EIP-1193 shim (helpers/chat-wallet.ts). We never fake an
 * authenticated session; when a live flow cannot run we skip with a reason.
 */
import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor } from '../fixtures';
import { injectChatWallet, freshWalletKey } from '../helpers/chat-wallet';
import { loginWithWallet, isAuthorized, AUTH_CONNECT, SIDEBAR } from '../helpers/chat-auth';
import { Wallet } from 'ethers';

function skipIfNoService() {
  test.skip(!baseURLFor('chat'), 'CHAT_BASE_URL not configured');
}

// Login drives a live SIWE + workspace-sync bootstrap; the WebDAV sync step is
// occasionally flaky per fresh wallet, so allow a couple of retries (each retry
// uses a new wallet).
test.describe.configure({ retries: 2 });

// CH-008 — unauthenticated protected routes redirect to /auth?redirect=<path>.
test(localizedTitle("【鉴权与登录准入 / E2E】 CH-008 未登录访问受保护路由重定向到 /auth", "CH-008 unauth protected route redirects to /auth"), async ({ page }) => {
  skipIfNoService();
  for (const target of ['/#/chat', '/#/settings']) {
    await page.goto(target);
    await expect
      .poll(() => page.url(), { timeout: 10_000 })
      .toMatch(/#\/auth\?redirect=/);
  }
});

const walletLogin = /^(钱包身份登录|Wallet Identity)$/;
const passkeySwitch = /^(切换到通行证登录|Switch to passkey sign-in)$/;

// CH-009 — users can discover both sign-in methods from the auth page.
test(localizedTitle("【鉴权与登录准入 / UI】 CH-009 登录页提供钱包身份和通行证入口", "CH-009 auth page offers wallet identity and passkey sign-in"), async ({ page }) => {
  skipIfNoService();
  await page.goto('/#/auth');
  await expect(page.getByRole('heading', { name: walletLogin })).toBeVisible();
  await expect(page.getByRole('button', { name: walletLogin })).toBeEnabled();
  await expect(page.getByRole('button', { name: passkeySwitch })).toBeVisible();
});

// CH-010 — a missing extension leaves the user at the auth gate with the passkey option.
test(localizedTitle("【鉴权与登录准入 / UI】 CH-010 未安装钱包时提示使用通行证登录", "CH-010 a missing wallet prompts the user to use passkey sign-in"), async ({ page }) => {
  skipIfNoService();
  await page.goto('/#/auth');
  await page.getByRole('button', { name: walletLogin }).click();
  await expect(page.getByText(/未检测到可用的钱包扩展|No wallet extension was detected/i)).toBeVisible({ timeout: 10_000 });
  await expect(page).toHaveURL(/#\/auth(?:\?|$)/);
  await expect(page.getByRole('button', { name: passkeySwitch })).toBeEnabled();
});

// CH-011 — wallet SIWE login establishes a valid authorization and enters the app.
test(localizedTitle("【鉴权与登录准入 / E2E】 CH-011 钱包 SIWE 登录成功后进入应用", "CH-011 wallet SIWE login enters the app"), async ({ page }) => {
  skipIfNoService();
  test.setTimeout(90_000);
  await loginWithWallet(page);
  expect(await isAuthorized(page)).toBe(true);
  expect(page.url()).not.toMatch(/#\/auth(\?|$)/);
  await expect(page.locator(SIDEBAR).first()).toBeVisible();
});

// CH-012 — central UCAN passport login.
test(localizedTitle("【鉴权与登录准入 / E2E】 CH-012 中心化通行证(central UCAN)登录链路", "CH-012 central UCAN (passport) login"), async () => {
  test.skip(
    true,
    'central UCAN login redirects to an external passport authorize page and requires an interactive session + callback that cannot be automated here (no live central session/credentials).',
  );
});

// CH-013 — wallet account mismatch surfaces a decision dialog.
test(localizedTitle("【鉴权与登录准入 / UI】 CH-013 钱包账户与应用账户不一致时给出选择", "CH-013 wallet/app account mismatch prompts a decision"), async ({ page }) => {
  skipIfNoService();
  test.setTimeout(60_000);
  await injectChatWallet(page, freshWalletKey());
  await page.goto('/#/auth');
  // Ask to sign in as a DIFFERENT address than the injected wallet holds.
  const bogus = Wallet.createRandom().address;
  const input = page.locator('input[class*="auth-wallet-select"]');
  await input.fill(bogus);
  await input.blur();
  await page.locator(AUTH_CONNECT).first().click();
  await expect(page.getByText(/钱包账户不一致|wallet account mismatch/i).first()).toBeVisible({
    timeout: 15_000,
  });
});

// CH-014 — an already-logged-in visit to /auth?redirect=<target> jumps to target.
test(localizedTitle("【鉴权与登录准入 / E2E】 CH-014 已登录访问 /auth 自动跳回目标页", "CH-014 logged-in /auth redirects to target"), async ({ page }) => {
  skipIfNoService();
  test.setTimeout(90_000);
  await loginWithWallet(page);
  await page.goto('/#/auth?redirect=%2Fsettings');
  await expect.poll(() => page.url(), { timeout: 15_000 }).toMatch(/#\/settings(\?|$)/);
});

// CH-015 — logout clears the local UCAN session and returns to the auth gate.
test(localizedTitle("【鉴权与登录准入 / E2E】 CH-015 退出登录清除本地授权会话", "CH-015 logout clears the session"), async ({ page }) => {
  skipIfNoService();
  test.setTimeout(90_000);
  await loginWithWallet(page);
  await page.goto('/#/settings');
  await page.getByRole('button', { name: /sign out|退出登录|退出/i }).first().click();
  await expect.poll(() => page.url(), { timeout: 15_000 }).toMatch(/#\/auth(\?|$)/);
  expect(await isAuthorized(page)).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('currentAccount'))).toBeNull();
});
