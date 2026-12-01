import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor } from '../fixtures';
import { liveTest } from '../helpers/live-conversation';

liveTest.use({ trace: 'off', screenshot: 'off', video: 'off' });

function skipNoService() {
  test.skip(!baseURLFor('chat'), 'CHAT_BASE_URL not configured');
}

async function downloadConversation(page: Page, format: 'text' | 'image') {
  await page.getByTitle('Export All Messages as Markdown', { exact: true }).click();
  const exporter = page.locator('.modal-mask').filter({ hasText: 'Export Messages' });
  await exporter.getByRole('combobox').selectOption(format);
  await exporter.getByText('Preview', { exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    exporter.locator('button').filter({ hasText: /^Download$/ }).click(),
  ]);
  const path = await download.path();
  if (!path) throw new Error('The exported conversation could not be downloaded');
  return { name: download.suggestedFilename(), contents: await readFile(path) };
}

liveTest(localizedTitle('【导出与分享 / E2E】 CH-088 导出会话为 Markdown', 'CH-088 export conversation as Markdown'), async ({ chatWallet, liveConversation }) => {
  const prompt = 'Reply with exactly the word turquoise.';
  await liveConversation.start(prompt);
  await expect(liveConversation.reply(/^turquoise[.!]?$/i)).toBeVisible({ timeout: 45_000 });
  const download = await downloadConversation(chatWallet.page, 'text');
  expect(download.name).toMatch(/\.md$/);
  const markdown = download.contents.toString('utf8');
  expect(markdown).toContain(prompt);
  expect(markdown).toMatch(/## Message From ChatGPT:\s+turquoise\b/i);
});

liveTest(localizedTitle('【导出与分享 / E2E】 CH-089 导出会话为 PNG 图片', 'CH-089 export conversation as PNG'), async ({ chatWallet, liveConversation }) => {
  await liveConversation.start('Reply with exactly the word scarlet.');
  await expect(liveConversation.reply(/^scarlet[.!]?$/i)).toBeVisible({ timeout: 45_000 });
  const download = await downloadConversation(chatWallet.page, 'image');
  expect(download.name).toMatch(/\.png$/);
  expect(download.contents.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(download.contents.readUInt32BE(16)).toBeGreaterThan(0);
  expect(download.contents.readUInt32BE(20)).toBeGreaterThan(0);
});

// CH-090 — creating an artifact either completes a KV round-trip or reports missing KV.
test(localizedTitle("【导出与分享 / API】 CH-090 通过 artifacts 分享生成分享页", "CH-090 artifacts share is persisted or reports missing KV"), async ({ request }) => {
  skipNoService();
  const content = `e2e-artifact-content-${Date.now()}`;
  const res = await request.post('/api/artifacts', {
    data: content,
    headers: { 'Content-Type': 'text/plain' },
    failOnStatusCode: false,
  });
  if (res.status() === 503) {
    expect(await res.json()).toEqual({ error: true, msg: 'Cloudflare KV is not configured' });
    return;
  }
  expect(res.status()).toBe(200);
  const created = await res.json();
  expect(created.code).toBe(0);
  expect(created.id).toEqual(expect.any(String));

  const stored = await request.get(`/api/artifacts?id=${encodeURIComponent(created.id)}`);
  expect(stored.status()).toBe(200);
  expect(await stored.text()).toBe(content);
});

// CH-091 — GET /api/artifacts?id=<id> reads persisted share content.
test(localizedTitle("【导出与分享 / API】 CH-091 读取 artifacts 分享内容", "CH-091 artifacts GET reads persisted share content"), async ({ request }) => {
  skipNoService();
  const content = `e2e-artifact-read-${Date.now()}`;
  const createdResponse = await request.post('/api/artifacts', {
    data: content,
    headers: { 'Content-Type': 'text/plain' },
    failOnStatusCode: false,
  });
  if (createdResponse.status() === 503) {
    expect(await createdResponse.json()).toEqual({ error: true, msg: 'Cloudflare KV is not configured' });
    return;
  }
  expect(createdResponse.status()).toBe(200);
  const created = await createdResponse.json();
  expect(created.code).toBe(0);
  const res = await request.get(`/api/artifacts?id=${encodeURIComponent(created.id)}`);
  expect(res.status()).toBe(200);
  expect(await res.text()).toBe(content);
});

// CH-092 — ShareGPT export sends the selected conversation and renders the returned link.
liveTest(localizedTitle("【导出与分享 / E2E】 CH-092 ShareGPT 分享导出", "CH-092 ShareGPT export"), async ({ chatWallet, liveConversation }) => {
  const { page } = chatWallet;
  let sharedItems: unknown[] = [];
  await page.route('**/sharegpt', async (route) => {
    const payload = route.request().postDataJSON() as { items?: unknown[] };
    sharedItems = payload.items ?? [];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id: 'tester-e2e-share' }),
    });
  });

  const prompt = 'Reply with exactly the word shareable.';
  await liveConversation.start(prompt);
  await expect(liveConversation.reply(/^shareable[.!]?$/i)).toBeVisible({ timeout: 45_000 });
  await page.getByTitle('Export All Messages as Markdown', { exact: true }).click();
  const exporter = page.locator('.modal-mask').filter({ hasText: 'Export Messages' });
  await exporter.getByText('Preview', { exact: true }).click();
  await exporter.getByRole('button', { name: /Share/ }).click();

  const shareDialog = page.locator('.modal-mask').last();
  await expect(shareDialog.locator('input[readonly]')).toHaveValue('https://shareg.pt/tester-e2e-share');
  expect(sharedItems).toContainEqual(expect.objectContaining({ from: 'human', value: prompt }));
  expect(sharedItems).toContainEqual(expect.objectContaining({ from: 'gpt' }));
});
