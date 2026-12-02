/**
 * social — authenticated home layout + end-to-end text message (SPA, 8082).
 *
 * These drive the real Vue 3 SPA with a seeded session (a real SIWE-issued JWT
 * placed in sessionStorage before boot), landing directly on `#/home/...`.
 *
 * Env:
 *  - SOCIAL_WEB_URL       Vue 3 SPA (8082). Tests skip when unset.
 *  - SOCIAL_BASE_URL      platform backend (8888) — for API-side setup.
 *  - SOCIAL_IDENTITY_URL  web3-identity (8901) — mints the seeded session(s).
 *
 * The SPA dev-proxies /api -> 8888, so the seeded token authenticates its own
 * XHRs (Home.vue calls GET /user/self on mount; a 400 would redirect to `/`).
 */
import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor, envFor } from '../fixtures';
import type { Page } from '@playwright/test';
import { befriend, newSiweIdentity, type Envelope } from '../helpers/auth';
import { makePng } from '../helpers/media';
import { seedSession } from '../helpers/session';

const spaURL = () => envFor('social')['SOCIAL_WEB_URL'];
const platformURL = () => baseURLFor('social');
const identityURL = () => envFor('social')['SOCIAL_IDENTITY_URL'];

function skipIfNoStack() {
  test.skip(
    !spaURL() || !platformURL() || !identityURL(),
    'SOCIAL_WEB_URL / SOCIAL_BASE_URL / SOCIAL_IDENTITY_URL required',
  );
}

// SO-UI-012 — seeded session lands on the chat home and renders the layout.
test(localizedTitle("【前端导航与聊天界面 / E2E】 SO-UI-012 播种会话进入聊天主界面渲染布局", "SO-UI-012 seeded session renders home layout"), async ({ page }) => {
  skipIfNoStack();
  const user = await newSiweIdentity(platformURL()!, identityURL()!);
  await seedSession(page, user.login);

  await page.goto(`${spaURL()}/#/home/chat`);

  // Left nav bar with the three router-links (chat / friend / group).
  await expect(page.locator('.navi-bar')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.navi-bar .icon-chat')).toBeVisible();
  await expect(page.locator('.navi-bar .icon-friend')).toBeVisible();
  await expect(page.locator('.navi-bar .icon-group')).toBeVisible();
  // Bottom actions: settings + exit.
  await expect(page.locator('.navi-bar .icon-setting')).toBeVisible();
  await expect(page.locator('.navi-bar .icon-exit')).toBeVisible();
  // The chat router-view is mounted (the Chat view's search box container).
  await expect(page.locator('.content-box')).toBeVisible();
  // We stayed authenticated (no redirect back to /login).
  await expect(page).toHaveURL(/#\/home\/chat$/);
});

// SO-UI-017 — end-to-end: open a friend conversation, type, send, see the bubble.
async function openFriendChat(page: Page) {
  // Set up two mutual friends via the API, then drive the UI as user A.
  const A = await newSiweIdentity(platformURL()!, identityURL()!);
  const B = await newSiweIdentity(platformURL()!, identityURL()!);
  await befriend(platformURL()!, A, B);

  await seedSession(page, A.login);
  await page.goto(`${spaURL()}/#/home/friend`);

  // Friend B shows up in A's friend list; open its detail, then "发消息".
  const friendItem = page.locator('.friend-item').first();
  await expect(friendItem).toBeVisible({ timeout: 15_000 });
  await friendItem.click();

  const sendMsgBtn = page.getByRole('button', { name: '发消息' });
  await expect(sendMsgBtn).toBeVisible({ timeout: 10_000 });
  await sendMsgBtn.click();

  // Now on the chat view with B active; wait for the ChatBox, then type.
  await expect(page).toHaveURL(/#\/home\/chat$/);
  return page.locator('.chat-box');
}

test(localizedTitle("【前端导航与聊天界面 / E2E】 SO-UI-017 端到端发送文本消息", "SO-UI-017 send a text message end-to-end"), async ({ page }) => {
  skipIfNoStack();
  test.slow();
  const chat = await openFriendChat(page);
  const editor = chat.locator('.edit-container[contenteditable="true"]');
  const text = `e2e-msg-${Date.now()}`;
  await editor.fill(text);
  await expect(editor).toContainText(text);
  const [sent] = await Promise.all([
    page.waitForResponse((response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/message/private/send'),
    ),
    chat.getByRole('button', { name: '发送', exact: true }).click(),
  ]);
  expect(sent.ok()).toBe(true);
  const payload = (await sent.json()) as Envelope<{ id: number; content: string }>;
  expect(payload.code).toBe(200);
  expect(payload.data.id).toBeGreaterThan(0);
  expect(payload.data.content).toBe(text);

  await expect(chat.locator('.message-text', { hasText: text })).toBeVisible({
    timeout: 15_000,
  });
});

test(localizedTitle("【前端导航与聊天界面 / E2E】 SO-UI-018 发送图片/文件/语音消息", "SO-UI-018 send image, file and voice messages"), async ({ page }) => {
  skipIfNoStack();
  test.slow();
  const chat = await openFriendChat(page);
  const waitForSentMessage = async (type: number, send: () => Promise<void>) => {
    const [response] = await Promise.all([
      page.waitForResponse((response) =>
        response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/message/private/send'),
      ),
      send(),
    ]);
    expect(response.ok()).toBe(true);
    const body = (await response.json()) as Envelope<{ id: number; type: number; content: string }>;
    expect(body.code).toBe(200);
    expect(body.data.id).toBeGreaterThan(0);
    expect(body.data.type).toBe(type);
    return JSON.parse(body.data.content);
  };

  const image = makePng(32, 32);
  const imageMessage = await waitForSentMessage(1, () =>
    chat.getByTitle('发送图片').locator('input[type=file]').setInputFiles({
      name: 'social-e2e.png',
      mimeType: 'image/png',
      buffer: image,
    }),
  );
  const imageObject = await page.request.get(imageMessage.originUrl);
  expect(imageObject.ok()).toBe(true);
  expect(await imageObject.body()).toEqual(image);

  const file = Buffer.from(`social file fixture ${crypto.randomUUID()}`);
  const fileMessage = await waitForSentMessage(2, () =>
    chat.getByTitle('发送文件').locator('input[type=file]').setInputFiles({
      name: 'social-e2e.txt',
      mimeType: 'text/plain',
      buffer: file,
    }),
  );
  expect(fileMessage.name).toBe('social-e2e.txt');
  const fileObject = await page.request.get(fileMessage.url);
  expect(fileObject.ok()).toBe(true);
  expect(await fileObject.body()).toEqual(file);

  await chat.getByTitle('发送语音').click();
  const recorder = page.getByRole('dialog', { name: '语音录制' });
  await recorder.getByRole('button', { name: '开始录音' }).click();
  await expect(recorder.getByText(/时长:\s*[1-9]\d*s/)).toBeVisible({ timeout: 10_000 });
  await recorder.getByRole('button', { name: '结束录音' }).click();
  const voiceMessage = await waitForSentMessage(3, () =>
    recorder.getByRole('button', { name: '立即发送' }).click(),
  );
  expect(voiceMessage.duration).toBeGreaterThan(0);
  const voiceObject = await page.request.get(voiceMessage.url);
  expect(voiceObject.ok()).toBe(true);
  const wav = await voiceObject.body();
  expect(wav.length).toBeGreaterThan(44);
  expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
  expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
});
