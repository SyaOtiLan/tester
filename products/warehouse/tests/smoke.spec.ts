/**
 * warehouse — frontend smoke.
 *
 * Env vars consumed:
 *   - WAREHOUSE_BASE_URL (Vite frontend, default http://localhost:5173)
 */
import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor, envFor } from '../fixtures';

test(localizedTitle("【文件管理与导航界面 / UI】 主页呈现可识别的标题", "home page renders a recognizable heading"), async ({ page }) => {
  test.skip(!baseURLFor('warehouse'), 'WAREHOUSE_BASE_URL not configured');
  const env = envFor('warehouse');
  await page.goto(env.baseURL!, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'Warehouse', exact: true })).toBeVisible({ timeout: 15_000 });
});
