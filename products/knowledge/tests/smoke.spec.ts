/**
 * knowledge — FastAPI + React/Vite.
 *
 * Env vars consumed:
 *   - KNOWLEDGE_BASE_URL (Vite frontend, default http://localhost:5113)
 *   - KNOWLEDGE_API_URL (FastAPI, default http://localhost:8000)
 */
import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor, envFor } from '../fixtures';
import { apiContext } from '../../../shared/api';

test(localizedTitle("【知识库与导航 / UI】 KN-UI-001 首页加载 Knowledge 登录页", "KN-UI-001 home loads the Knowledge sign-in page"), async ({ page }) => {
  test.skip(!baseURLFor('knowledge'), 'KNOWLEDGE_BASE_URL not configured');
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: '进入 Knowledge' })).toBeVisible();
});

test(localizedTitle("【知识库与导航 / UI】 KN-UI-002 未登录访问知识库跳转到登录页", "KN-UI-002 unauthenticated library navigation opens sign-in"), async ({ page }) => {
  test.skip(!baseURLFor('knowledge'), 'KNOWLEDGE_BASE_URL not configured');
  await page.goto('/kbs');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: '进入 Knowledge' })).toBeVisible();
});

test(localizedTitle("【知识库与导航 / API】 KN-API-001 健康检查返回 ok", "KN-API-001 health endpoint reports ok"), async () => {
  const apiURL = envFor('knowledge')['KNOWLEDGE_API_URL'];
  test.skip(!apiURL, 'KNOWLEDGE_API_URL not configured');
  const ctx = await apiContext(apiURL!);
  try {
    const res = await ctx.get('/health');
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  } finally {
    await ctx.dispose();
  }
});
