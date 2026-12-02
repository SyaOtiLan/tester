import { randomBytes } from 'node:crypto';
import { request } from '@playwright/test';
import { localizedTitle } from '../../../shared/title';
import { test as base, expect, baseURLFor, envFor } from '../fixtures';
import { apiGet, apiPost, createProject, loginPassword } from '../helpers/api';

const baseURL = baseURLFor('project');
const test = base.extend<{ admin: { url: string; email: string; token: string; userid: number } }>({
  admin: async ({}, use) => {
    const { PROJECT_ADMIN_EMAIL: email, PROJECT_ADMIN_PASSWORD: password } = envFor('project');
    base.skip(!baseURL, 'PROJECT_BASE_URL not configured');
    base.skip(process.env.TESTER_LOCAL_SOURCE_MODE !== '1', 'Admin cases require an isolated source-mode Project instance');
    if (!email || !password) throw new Error('Project administrator fixture is missing');
    const user = await loginPassword(baseURL!, email, password);
    expect(user.ret, 'Temporary Project admin can sign in with email and password').toBe(1);
    expect(typeof user.data?.token === 'string', 'Login returns a session token').toBe(true);
    await use({ url: baseURL!, email, token: user.data.token, userid: Number(user.data.userid) });
  },
});

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

function member() {
  return {
    email: `pj_${randomBytes(6).toString('hex')}@e2e.local`,
    password: 'Aa1!' + randomBytes(8).toString('hex'),
    nickname: 'Tester member',
  };
}

function listMembers(admin: { url: string; token: string }, email: string) {
  const query = new URLSearchParams({
    'keys[key]': email,
    'keys[identity]': '',
    'keys[disable]': '',
    'keys[email_verity]': '',
    'keys[bot]': '',
  });
  return apiGet<{ data: { email: string; userid: number }[] }>(admin.url, '/api/users/lists?' + query, admin.token);
}

test(localizedTitle('【自动化访问令牌 / API】 PJ-123 令牌审计记录', 'PJ-123 automation token creation records an audit event'), async ({ admin }) => {
  const suffix = randomBytes(4).toString('hex');
  const project = await createProject(admin.url, admin.token, { name: 'Audit ' + suffix });
  const name = 'audit-' + suffix;
  const created = await apiPost(admin.url, '/api/token/create', {
    name, project_ids: [project.id], scopes: ['file_cabinet'],
  }, admin.token);
  expect(created.ret).toBe(1);
  const query = new URLSearchParams({
    action: 'token.create', result: 'success', userid: String(admin.userid),
  });
  const audits = await apiGet(admin.url, '/api/token/admin/audits?' + query, admin.token);
  expect(audits.ret).toBe(1);
  expect(audits.data.data).toEqual(expect.arrayContaining([
    expect.objectContaining({
      action: 'token.create', result: 'success', userid: admin.userid,
      token: expect.objectContaining({ name, id: created.data.id }),
    }),
  ]));
});

test(localizedTitle('【团队/会员管理(管理员) / API】 PJ-126 管理员获取会员列表', 'PJ-126 admin lists members'), async ({ admin }) => {
  const list = await listMembers(admin, admin.email);
  expect(list.ret).toBe(1);
  expect(list.data.data).toEqual(expect.arrayContaining([expect.objectContaining({ email: admin.email })]));
});

test(localizedTitle('【团队/会员管理(管理员) / API】 PJ-127 管理员创建用户', 'PJ-127 admin creates a user'), async ({ admin }) => {
  const account = member();
  const created = await apiPost(admin.url, '/api/users/createuser', account, admin.token);
  expect(created.ret).toBe(1);
  const list = await listMembers(admin, account.email);
  expect(list.ret).toBe(1);
  expect(list.data.data).toEqual([expect.objectContaining({ email: account.email, userid: created.data.userid })]);
});

test(localizedTitle('【团队/会员管理(管理员) / API】 PJ-128 管理员批量导入预览/导入', 'PJ-128 admin previews and imports members'), async ({ admin }) => {
  const account = member();
  const ctx = await request.newContext({ baseURL: admin.url, extraHTTPHeaders: { token: admin.token } });
  try {
    const response = await ctx.post('/api/users/import/preview', {
      multipart: {
        file: {
          name: 'members.csv',
          mimeType: 'text/csv',
          buffer: Buffer.from(`email,nickname,password\n${account.email},${account.nickname},${account.password}\n`),
        },
      },
    });
    expect(response.ok()).toBe(true);
    const preview = await response.json();
    expect(preview.ret).toBe(1);
    expect(preview.data.valid).toBe(1);
    expect(preview.data.rows.map(({ email, status }: { email: string; status: string }) => ({ email, status })))
      .toEqual([{ email: account.email, status: 'ok' }]);
    const before = await listMembers(admin, account.email);
    expect(before.ret).toBe(1);
    expect(before.data.data).toEqual([]);

    const imported = await apiPost(admin.url, '/api/users/import', { rows: preview.data.rows }, admin.token);
    expect(imported.ret).toBe(1);
    expect(imported.data).toMatchObject({ total: 1, success: 1, failed: [] });
    const after = await listMembers(admin, account.email);
    expect(after.ret).toBe(1);
    expect(after.data.data).toEqual([expect.objectContaining({ email: account.email })]);
  } finally {
    await ctx.dispose();
  }
});

test(localizedTitle('【团队/会员管理(管理员) / API】 PJ-129 部门列表增删改', 'PJ-129 admin creates, renames and deletes a department'), async ({ admin }) => {
  const suffix = randomBytes(4).toString('hex');
  const name = 'Team ' + suffix;
  const renamed = 'Group ' + suffix;
  const list = async () => {
    const result = await apiGet<{ id: number; name: string }[]>(admin.url, '/api/users/department/list', admin.token);
    expect(result.ret).toBe(1);
    return result.data;
  };
  const params = new URLSearchParams({ name, owner_userid: String(admin.userid) });
  const created = await apiGet(admin.url, '/api/users/department/add?' + params, admin.token);
  expect(created.ret).toBe(1);
  const department = (await list()).find((item) => item.name === name);
  if (!department) throw new Error('Created department did not appear in the list');
  params.set('id', String(department.id));
  params.set('name', renamed);
  const updated = await apiGet(admin.url, '/api/users/department/add?' + params, admin.token);
  expect(updated.ret).toBe(1);
  expect((await list()).find((item) => item.id === department.id)?.name).toBe(renamed);
  const removed = await apiGet(admin.url, '/api/users/department/del?id=' + department.id, admin.token);
  expect(removed.ret).toBe(1);
  expect((await list()).some((item) => item.id === department.id)).toBe(false);
});
