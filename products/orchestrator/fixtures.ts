import type { Page, Response } from '@playwright/test';
import { test as base, expect, baseURLFor } from '../../shared/fixtures';
import { onboardWalletIdentity, type OnboardedIdentity } from '../router/helpers/identity';
import { loadWalletContext, teardownWalletContext } from '../wallet/helpers/extension';
import { stubPublicEndpoints } from '../wallet/helpers/network';
import { createAndUnlockWallet, TEST_PASSWORD, waitForApproval } from '../wallet/helpers/popup';

interface WalletConsole {
  page: Page;
  identity: OnboardedIdentity;
  challenge: Response;
  verification: Response;
}

export const test = base.extend<{ walletConsole: WalletConsole }>({
  walletConsole: async ({}, use, testInfo) => {
    const baseURL = baseURLFor('orchestrator');
    if (!baseURL) {
      // eslint-disable-next-line playwright/no-skipped-test -- The suite can be listed before service setup.
      base.skip(true, 'ORCHESTRATOR_BASE_URL not configured');
      return;
    }
    testInfo.setTimeout(150_000);
    const wallet = await loadWalletContext();
    try {
      await stubPublicEndpoints(wallet.context);
      const popup = await createAndUnlockWallet(wallet.context, wallet.extensionId);
      const identity = await onboardWalletIdentity({
        popup,
        request: wallet.context.request,
        password: TEST_PASSWORD,
      });
      const page = await wallet.context.newPage();
      await page.goto(baseURL);
      const connect = page.getByRole('button', { name: '连接钱包并继续' });
      await expect(connect).toBeVisible();

      const responseFor = (step: string) =>
        page.waitForResponse((response) =>
          response.request().method() === 'POST' &&
          new URL(response.url()).pathname === '/api/v1/public/auth/identity/login/' + step);
      const [challenge, approval] = await Promise.all([
        responseFor('session'),
        waitForApproval(wallet.context, wallet.extensionId, { requestType: 'connect' }),
        connect.click(),
      ]);
      expect(challenge.ok(), 'Orchestrator issues a wallet identity challenge').toBe(true);
      const [verification] = await Promise.all([
        responseFor('verify'),
        approval.locator('#approveConnect').click(),
      ]);
      expect(verification.ok(), 'Orchestrator accepts the signed wallet presentation').toBe(true);
      await expect(page).toHaveURL(/\/overview$/);
      await use({ page, identity, challenge, verification });
    } finally {
      await teardownWalletContext(wallet);
    }
  },
});

export { expect, envFor, baseURLFor, hasEnv } from '../../shared/fixtures';
