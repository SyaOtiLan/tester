import { randomBytes } from 'node:crypto';
import { localizedTitle } from '../../../shared/title';
import { test, expect } from '../fixtures';
import { liveTest } from '../helpers/live-conversation';

const LLM_REASON = 'requires a dedicated live conversation scenario with an upstream model';

liveTest.use({ trace: 'off', screenshot: 'off', video: 'off' });

liveTest(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-030 发送消息获得流式回复", "CH-030 send message gets streamed reply"), async ({ liveConversation }) => {
  await liveConversation.start('Reply with exactly the word green.');
  await expect(liveConversation.reply(/^green[.!]?$/i)).toBeVisible({ timeout: 45_000 });
});

liveTest(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-031 多轮上下文连续对话", "CH-031 multi-turn context continuity"), async ({ chatWallet, liveConversation }) => {
  const planetName = `Orba-${randomBytes(4).toString('hex')}`;
  await liveConversation.start(`In this fictional story the planet is called ${planetName}. Reply only "acknowledged".`);
  await expect(liveConversation.reply(/^acknowledged[.!]?$/i)).toBeVisible({ timeout: 45_000 });
  const input = chatWallet.page.locator('#chat-input');
  await input.fill('What is the name of the planet in this story? Reply with only its name.');
  await liveConversation.send(() => input.press('Enter'));
  await expect(liveConversation.reply(new RegExp(`^${planetName}[.!]?$`, 'i'))).toBeVisible({ timeout: 45_000 });
});

test(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-032 流式过程中\"停止响应\"中断", "CH-032 stop streaming mid-response"), async () => {
  test.skip(true, LLM_REASON + ' Would assert Stop aborts the request and keeps partial content.');
});
liveTest(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-033 重试/重新生成回复", "CH-033 retry / regenerate reply"), async ({ chatWallet, liveConversation }) => {
  const prompt = 'Reply with exactly the word violet.';
  await liveConversation.start(prompt);
  const reply = liveConversation.reply(/^violet[.!]?$/i);
  await expect(reply).toBeVisible({ timeout: 45_000 });
  const message = chatWallet.page.locator('[class*="chat-message-container"]')
    .filter({ has: chatWallet.page.getByText(/^violet[.!]?$/i) });
  await message.hover();
  const retry = message.locator('[class*="chat-input-action"].clickable')
    .filter({ has: chatWallet.page.getByText('Retry', { exact: true }) });
  await liveConversation.send(() => retry.click());
  await expect(reply).toBeVisible({ timeout: 45_000 });
  await expect(chatWallet.page.locator('[class*="chat-message-item"]').getByText(prompt, { exact: true })).toHaveCount(1);
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-034 编辑已发送消息并重发", "CH-034 edit a sent message and resend"), async () => {
  test.skip(true, LLM_REASON + ' Would need an existing user message in a live session.');
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / UI】 CH-035 删除单条消息", "CH-035 delete a single message"), async () => {
  test.skip(true, LLM_REASON + ' Would need a session containing messages.');
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / UI】 CH-036 复制消息内容", "CH-036 copy message content"), async () => {
  test.skip(true, LLM_REASON + ' Would need an assistant reply to copy.');
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / UI】 CH-037 会话内切换模型", "CH-037 switch model within a conversation"), async () => {
  test.skip(true, LLM_REASON + ' Would need multiple available models and an open chat.');
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / UI】 CH-038 Markdown/代码块渲染", "CH-038 markdown / code block rendering"), async () => {
  test.skip(true, LLM_REASON + ' Would need an assistant reply containing markdown/code.');
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-039 上传图片进行多模态提问", "CH-039 multimodal image-upload question"), async () => {
  test.skip(true, LLM_REASON + ' Additionally needs a VISION_MODELS-capable model.');
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-040 无效/错误 API Key 时优雅报错", "CH-040 invalid/wrong API key graceful error"), async () => {
  test.skip(
    true,
    'reaching the chat Send action requires a usable text model; with an empty catalog and no provider key the app stays on /setup, and injecting a synthetic model routes back to /setup and destabilises workspace sync. Cannot deterministically produce the in-chat upstream-auth error UI here.',
  );
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / UI】 CH-041 清除当前会话上下文", "CH-041 clear current conversation context"), async () => {
  test.skip(true, LLM_REASON + ' Would need a multi-message session to insert a clear divider.');
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-042 历史过长自动摘要压缩", "CH-042 auto-summary compression of long history"), async () => {
  test.skip(true, LLM_REASON + ' Additionally needs SUMMARIZE_MODEL and an over-threshold history.');
});
