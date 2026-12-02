import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor } from '../fixtures';

test.beforeEach(async ({ page }) => {
  test.skip(!baseURLFor('knowledge'), 'KNOWLEDGE_BASE_URL not configured');
  await page.goto('/');
});

test(localizedTitle('【知识库与导航 / UI】 KN-UI-003 首页展示 Knowledge 工作流', 'KN-UI-003 landing shows the Knowledge workflow'), async ({ page }) => {
  await expect(page.getByRole('list', { name: 'Knowledge 工作流' })).toBeVisible();
});

test(localizedTitle('【知识库与导航 / UI】 KN-UI-004 默认提供钱包登录', 'KN-UI-004 wallet sign-in is available by default'), async ({ page }) => {
  await expect(page.getByRole('button', { name: '钱包身份' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '连接钱包并继续' })).toBeEnabled();
});

test(localizedTitle('【登录页 / UI】 KN-UI-005 可切换到夜莺通行证并切回钱包', 'KN-UI-005 switch between Passport and wallet sign-in'), async ({ page }) => {
  const passport = page.getByRole('button', { name: '夜莺通行证', exact: true });
  const wallet = page.getByRole('button', { name: '钱包身份' });
  await passport.click();
  await expect(passport).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '打开夜莺通行证' })).toBeVisible();
  await wallet.click();
  await expect(wallet).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '连接钱包并继续' })).toBeVisible();
});
