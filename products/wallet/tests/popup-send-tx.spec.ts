/**
 * WL-E2E-001 exercises popup signing and broadcast against an isolated EVM.
 * Each test starts its own Ganache chain with a funded public test mnemonic.
 * The transaction is mined by the EVM and checked independently through RPC.
 */
import type { AddressInfo } from 'node:net';
import ganache from 'ganache';
import { JsonRpcProvider, parseEther } from 'ethers';
import { localizedTitle } from '../../../shared/title';
import { test, expect } from '../fixtures';
import { loadWalletContext, teardownWalletContext } from '../helpers/extension';
import { stubPublicEndpoints } from '../helpers/network';
import {
  addCustomNetwork,
  byId,
  openPopup,
  openTransferPage,
  pickTransferNetwork,
} from '../helpers/popup';

// Public Hardhat fixture. This mnemonic is used only on the per-test local chain.
const TEST_MNEMONIC = 'test test test test test test test test test test test junk';
const TEST_PASSWORD = 'E2E-password-2026';
const RECIPIENT = '0x0000000000000000000000000000000000000001';
const SEND_AMOUNT_ETH = '0.000001';

test(localizedTitle(
  '【转账与交易 / E2E】 WL-E2E-001 在独立 EVM 链广播真实交易并验证回执和余额',
  'WL-E2E-001: broadcast a popup transaction on an isolated EVM and verify receipt and balance',
), async ({ recorder }) => {
  test.setTimeout(60_000);
  const chain = ganache.server({
    chain: { chainId: 1337 },
    wallet: { mnemonic: TEST_MNEMONIC, defaultBalance: 100 },
    logging: { quiet: true },
  });
  await chain.listen(0, '127.0.0.1');
  const rpcUrl = `http://127.0.0.1:${(chain.address() as AddressInfo).port}`;
  const provider = new JsonRpcProvider(rpcUrl, 1337, { cacheTimeout: -1 });
  let ctx: Awaited<ReturnType<typeof loadWalletContext>> | undefined;
  try {
    ctx = await loadWalletContext();
    await stubPublicEndpoints(ctx.context);
    const popup = await openPopup(ctx.context, ctx.extensionId);
    await byId(popup, 'welcomePage').waitFor({ state: 'visible' });
    await byId(popup, 'welcomeImportWalletBtn').click();
    await byId(popup, 'importPage').waitFor({ state: 'visible' });
    await byId(popup, 'importMnemonic').fill(TEST_MNEMONIC);
    await byId(popup, 'importAccountName').fill('Local EVM E2E Wallet');
    await byId(popup, 'importWalletPassword').fill(TEST_PASSWORD);
    await byId(popup, 'importBtn').click();
    await byId(popup, 'walletPage').waitFor({ state: 'visible', timeout: 30_000 });

    const added = await addCustomNetwork(popup, {
      chainName: 'Local EVM E2E', chainId: '0x539', rpcUrl, symbol: 'ETH',
    });
    expect(added.success, added.error).toBe(true);
    await openTransferPage(popup);
    const selector = await pickTransferNetwork(popup, rpcUrl);
    await expect(selector.locator('.network-label')).toHaveText('Local EVM E2E');
    const accounts = await provider.listAccounts();
    const sender = await accounts[0]!.getAddress();
    const recipientBalance = await provider.getBalance(RECIPIENT);
    await recorder.step(popup, '已切换到独立本地 EVM 测试链', {
      note: '链由本用例独占，使用公开测试助记词和初始测试余额。',
    });

    await byId(popup, 'recipientAddress').fill(RECIPIENT);
    await byId(popup, 'amount').fill(SEND_AMOUNT_ETH);
    // Unlock can appear after a background-worker restart.
    const passwordPrompt = popup.locator('#passwordPromptModal');
    const unlock = popup.addLocatorHandler(passwordPrompt, async () => {
      await popup.locator('#passwordPromptInput').fill(TEST_PASSWORD);
      await popup.locator('#passwordPromptConfirm').click();
    });
    await unlock;
    await byId(popup, 'sendBtn').click();
    const txItem = popup.locator(
      '#transactionList .transaction-item[data-tx-hash]:not([data-tx-hash=""])',
    ).first();
    await expect(txItem).toBeVisible({ timeout: 30_000 });
    const hash = await txItem.getAttribute('data-tx-hash');
    expect(hash).toMatch(/^0x[0-9a-fA-F]{64}$/);
    const transaction = await provider.getTransaction(hash!);
    expect(transaction).toMatchObject({
      from: sender, to: RECIPIENT, value: parseEther(SEND_AMOUNT_ETH), chainId: 1337n,
    });
    const receipt = await provider.waitForTransaction(hash!, 1, 10_000);
    expect(receipt?.status).toBe(1);
    expect(receipt?.hash).toBe(hash);
    expect(await provider.getBalance(RECIPIENT)).toBe(
      recipientBalance + parseEther(SEND_AMOUNT_ETH),
    );
    await recorder.step(popup, '活动列表与 EVM 链上交易一致', {
      note: '独立 RPC 校验交易双方、金额、链 ID、成功回执和收款余额增量。',
    });
  } finally {
    if (ctx) await teardownWalletContext(ctx);
    provider.destroy();
    await chain.close();
  }
});
