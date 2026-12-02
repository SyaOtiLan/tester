/** Uses ORCHESTRATOR_BASE_URL and ORCHESTRATOR_API_URL. */
import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor, envFor } from '../fixtures';

function skipIfNoService() {
  // The product suite remains listable and safely skippable before local bring-up.
  // eslint-disable-next-line playwright/no-skipped-test
  test.skip(!baseURLFor('orchestrator'), 'ORCHESTRATOR_BASE_URL not configured');
}

test(
  localizedTitle(
    '【登录与控制台 / E2E】真实钱包完成登录并进入受保护控制台',
    'real wallet login reaches the protected orchestrator console',
  ),
  async ({ walletConsole, recorder }) => {
    const { page, identity, challenge, verification } = walletConsole;
    const challengeBody = await challenge.json();
    expect(challengeBody.code).toBe(0);
    expect(challengeBody.data.audience).toBe(new URL(page.url()).origin);
    expect(challengeBody.data.scopes).toEqual(
      expect.arrayContaining(['identity.basic', 'identity.wallet', 'identity.username', 'identity.email']),
    );
    expect(challengeBody.data.nonce).toBeTruthy();
    expect(challengeBody.data.session_id).toBeTruthy();

    const login = await verification.json();
    expect(login.code).toBe(0);
    expect(login.data.did).toBe(identity.did);
    expect(login.data.auth_type).toBe('wallet_identity');
    await expect(page.getByRole('heading', { name: '运行概览' })).toBeVisible();
    await recorder.step(page, '钱包身份凭证验证通过并进入运行概览');

    const session = await page.request.get(new URL('/api/v1/public/auth/me', page.url()).href);
    expect(session.status()).toBe(200);
    const user = await session.json();
    expect(user.wallet_id.toLowerCase()).toBe(identity.address.toLowerCase());
    expect(user.did).toBe(identity.did);
    expect(user.username).toBe(identity.username);
    expect(user.auth_type).toBe('wallet_identity');
    const authCookie = (await page.context().cookies()).find(
      (cookie) => cookie.name === 'hub_session',
    );
    expect(authCookie?.httpOnly).toBe(true);
    expect(authCookie?.value).toBeTruthy();

    await page.getByRole('link', { name: '运行时实例' }).click();
    await expect(page).toHaveURL(/\/runtime$/);
    await expect(page.getByRole('heading', { name: '运行时实例' })).toBeVisible();
    await recorder.step(page, '登录会话可访问运行时实例页面');
  },
);

test(
  localizedTitle(
    '【登录与控制台 / E2E】未登录访问运行时页面回到登录页',
    'unauthenticated runtime access redirects to the login page',
  ),
  async ({ page, recorder }) => {
    skipIfNoService();
    const unauthorizedSession = page.waitForResponse((response) =>
      response.url().includes('/api/v1/public/auth/me'),
    );
    await page.goto('/runtime');
    expect((await unauthorizedSession).status()).toBe(401);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('button', { name: '连接钱包并继续' })).toBeVisible();
    await recorder.step(page, '未登录访问受保护路由被重定向到登录页');
  },
);

test(
  localizedTitle(
    '【登录与控制台 / UI】未安装钱包时显示可理解的登录错误',
    'login shows a useful error when no wallet provider is installed',
  ),
  async ({ page }) => {
    skipIfNoService();
    await page.goto('/');
    await page.getByRole('button', { name: '连接钱包并继续' }).click();
    await expect(page.getByRole('alert')).toContainText('未检测到夜莺钱包或兼容钱包扩展');
  },
);

test(
  localizedTitle(
    '【健康检查 / API】控制面健康检查可达',
    'orchestrator health endpoint is reachable',
  ),
  async () => {
    const apiURL = envFor('orchestrator').ORCHESTRATOR_API_URL;
    // The API probe is optional when running only the frontend suite.
    // eslint-disable-next-line playwright/no-skipped-test
    test.skip(!apiURL, 'ORCHESTRATOR_API_URL not configured');
    const response = await fetch(`${apiURL}/api/v1/public/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, service: 'orchestrator' });
  },
);
