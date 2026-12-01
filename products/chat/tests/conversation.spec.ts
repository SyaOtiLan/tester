import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor, envFor } from '../fixtures';
import { loginWithWallet, openRoute } from '../helpers/chat-auth';
import { createTestToken } from '../../router/helpers/test-token';

const LLM_REASON = 'requires a dedicated live conversation scenario with an upstream model';

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

test(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-030 发送消息获得流式回复", "CH-030 send message gets streamed reply"), async ({ chatWallet, request }) => {
  test.skip(process.env.TESTER_LOCAL_SOURCE_MODE !== '1', 'The live Router connection fixture requires source mode');
  const routerURL = baseURLFor('router');
  const { ROUTER_PERSONAL_UPSTREAM_BASE_URL: baseURL, ROUTER_PERSONAL_UPSTREAM_KEY: apiKey, ROUTER_PERSONAL_UPSTREAM_MODEL: model } = envFor('router');
  if (!routerURL || !baseURL || !apiKey || !model) {
    throw new Error('Configure the Router BYOK URL, key and model for Chat');
  }
  const routerOrigin = new URL(routerURL).origin;
  const token = await createTestToken(routerURL!, `chat-e2e-${Date.now().toString(36)}`, {
    baseURL, apiKey, model,
  });
  const { page } = chatWallet;
  try {
    const catalog = await request.get(new URL('/v1/models', routerURL).href, {
      headers: { Authorization: `Bearer ${token.key}` },
    });
    expect(catalog.ok(), 'Router model catalog HTTP ' + catalog.status()).toBe(true);
    const modelsForToken = (await catalog.json()).data as { id: string; supported_endpoints?: string[] }[];
    expect(modelsForToken.some(({ id, supported_endpoints }) =>
      id === model && Boolean(supported_endpoints?.length),
    ), 'Router advertises the personal model and its supported endpoints').toBe(true);
    await loginWithWallet(chatWallet);
    await openRoute(page, `/router?${new URLSearchParams({ token: token.key })}`);
    await expect.poll(() => new URL(page.url()).hash === '#/router', {
      message: 'Chat applies the imported Router token and removes the query parameter',
    }).toBe(true);
    await openRoute(page, '/new-chat');
    const models = page.locator('[class*="model-selector"] select');
    const option = models.locator(`option[value^=${JSON.stringify(model + '@')}]`).first();
    const modelValue = await option.getAttribute('value', { timeout: 20_000 });
    if (!modelValue) throw new Error('Chat did not offer the live BYOK model');
    await models.selectOption(modelValue);
    const draft = page.locator('textarea[class*="launch-input"]');
    await draft.fill('Reply with exactly the word green.');
    const [response] = await Promise.all([
      page.waitForResponse((item) => {
        const url = new URL(item.url());
        return url.origin === routerOrigin
          && /\/(?:chat\/completions|responses)$/.test(url.pathname)
          && item.request().method() === 'POST';
      }, { timeout: 45_000 }),
      draft.press('Enter'),
    ]);
    expect(response.ok(), 'Live Router returned HTTP ' + response.status()).toBe(true);
    expect(response.headers()['content-type']).toContain('text/event-stream');
    expect((await response.request().headerValue('authorization')) === `Bearer ${token.key}`,
      'Chat sends the imported Router token with the inference request').toBe(true);
    await expect(page).toHaveURL(/#\/chat(?:\?|$)/);
    await expect(page.locator('[class*="chat-message-item"]').getByText(/^green[.!]?$/i).last()).toBeVisible({ timeout: 45_000 });
  } finally {
    await token.cleanup();
  }
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-031 多轮上下文连续对话", "CH-031 multi-turn context continuity"), async () => {
  test.skip(true, LLM_REASON + ' Would assert the 2nd reply reflects prior-turn context.');
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-032 流式过程中\"停止响应\"中断", "CH-032 stop streaming mid-response"), async () => {
  test.skip(true, LLM_REASON + ' Would assert Stop aborts the request and keeps partial content.');
});
test(localizedTitle("【LLM 会话(依赖 key/令牌) / E2E】 CH-033 重试/重新生成回复", "CH-033 retry / regenerate reply"), async () => {
  test.skip(true, LLM_REASON + ' Would assert Retry re-requests on the same context.');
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
