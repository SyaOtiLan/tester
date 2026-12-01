import { expect, type Page } from '@playwright/test';
import type { ChatWallet } from '../fixtures';

export const WALLET_LOGIN = /^(钱包身份登录|Wallet Identity)$/;
export const SIDEBAR = '[class*="home_sidebar"], [class*="sidebar"]';

/** Approve the real extension prompt and wait for Chat's Workspace and sidebar. */
export async function loginWithWallet({ page, waitForApproval }: ChatWallet) {
  const [approval] = await Promise.all([
    waitForApproval(),
    page.getByRole('button', { name: WALLET_LOGIN }).click(),
  ]);
  const [exchange] = await Promise.all([
    page.waitForResponse((response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/public/identity/authorize/exchange'),
    approval.locator('#approveConnect').click(),
  ]);
  expect(exchange.ok(), `Node exchanges the wallet authorization code (HTTP ${exchange.status()})`).toBe(true);
  await waitForSidebar(page);
  return exchange.json();
}

export async function waitForSidebar(page: Page): Promise<void> {
  await expect(page.locator(SIDEBAR).first()).toBeVisible({ timeout: 30_000 });
}

export async function openRoute(page: Page, route: string): Promise<void> {
  await page.goto(new URL(`/#${route}`, page.url()).href);
}
