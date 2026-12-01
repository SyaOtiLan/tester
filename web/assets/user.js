const message = document.querySelector('#user-message');
const profile = document.querySelector('#profile');
const adminArea = document.querySelector('#admin-area');
let csrfToken = '';

function formatDate(value) {
  if (!value) return '暂无记录';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN');
}

function showProfile(identity) {
  const username = identity.username || 'Tester 用户';
  document.querySelector('#profile-title').textContent = username;
  document.querySelector('#avatar').textContent = [...username][0] || 'T';
  document.querySelector('#role-badge').textContent = identity.role === 'admin' ? '管理员' : '成员';
  document.querySelector('#profile-did').textContent = identity.did;
  document.querySelector('#profile-username').textContent = username;
  document.querySelector('#profile-email').textContent = identity.email || '钱包身份未提供邮箱';
  document.querySelector('#profile-wallet').textContent = identity.wallet_address || '钱包身份未提供地址';
  document.querySelector('#profile-requested').textContent = formatDate(identity.requested_at);
  document.querySelector('#profile-login').textContent = formatDate(identity.last_login_at);
  profile.hidden = false;
  adminArea.hidden = identity.role !== 'admin';
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  let payload = {};
  try { payload = await response.json(); } catch {}
  if (!response.ok) throw new Error(payload.error || `请求失败（HTTP ${response.status}）`);
  return payload;
}

async function loadMembers() {
  const list = document.querySelector('#member-list');
  const status = document.querySelector('#member-status');
  status.textContent = '';
  try {
    const users = await requestJson('/api/auth/users');
    list.replaceChildren();
    for (const user of users) {
      const row = document.createElement('div');
      row.className = 'member-row';
      const details = document.createElement('div');
      details.className = 'member-detail';
      const name = document.createElement('strong');
      name.textContent = user.display_name || user.did.slice(-10);
      const did = document.createElement('span');
      did.textContent = user.did;
      const state = document.createElement('span');
      state.className = 'member-state';
      state.textContent = user.role === 'admin' ? '管理员' : user.status === 'pending' ? '等待授权' : user.status === 'active' ? '已授权' : '已停用';
      details.append(name, did, state);
      row.append(details);
      if (user.role !== 'admin') {
        const action = document.createElement('button');
        action.className = 'button button-quiet';
        action.type = 'button';
        action.textContent = user.status === 'pending' ? '批准访问' : user.status === 'active' ? '撤销访问' : '重新授权';
        action.addEventListener('click', async () => {
          action.disabled = true;
          const operation = user.status === 'pending' || user.status === 'disabled' ? 'approve' : 'revoke';
          try {
            await requestJson(`/api/auth/users/${operation}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-Tester-CSRF': csrfToken },
              body: JSON.stringify({ did: user.did }),
            });
            await loadMembers();
          } catch (error) {
            status.textContent = error.message;
            action.disabled = false;
          }
        });
        row.append(action);
      }
      list.append(row);
    }
    if (!users.length) list.textContent = '目前没有 Tester 成员。';
  } catch (error) {
    status.textContent = error.message;
  }
}

async function tokenRequest(operation = '', body) {
  return requestJson(`/api/auth/analysis-tokens${operation}`, body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Tester-CSRF': csrfToken },
    body: JSON.stringify(body),
  } : {});
}

async function loadTokens() {
  const list = document.querySelector('#token-list');
  const status = document.querySelector('#token-status');
  status.textContent = '';
  try {
    const { tokens } = await tokenRequest();
    list.replaceChildren();
    for (const token of tokens) {
      const expired = Date.parse(token.expires_at) <= Date.now();
      const state = token.revoked_at ? '已撤销' : expired ? '已到期' : '有效';
      const row = document.createElement('div');
      row.className = 'token-row';
      const summary = document.createElement('span');
      summary.textContent = `${token.label} · ${state} · 到期 ${formatDate(token.expires_at)}`;
      row.append(summary);
      if (!token.revoked_at && !expired) {
        const revoke = document.createElement('button');
        revoke.className = 'button button-quiet';
        revoke.type = 'button';
        revoke.textContent = '撤销';
        revoke.addEventListener('click', async () => {
          revoke.disabled = true;
          try {
            await tokenRequest('/revoke', { id: token.id });
            await loadTokens();
          } catch (error) {
            status.textContent = error.message;
            revoke.disabled = false;
          }
        });
        row.append(revoke);
      }
      list.append(row);
    }
    if (!tokens.length) list.textContent = '尚未生成分析 Token。';
  } catch (error) {
    status.textContent = error.message;
  }
}

async function loadSession() {
  try {
    const identity = await requestJson('/api/auth/status');
    csrfToken = identity.csrf;
    showProfile(identity);
    if (identity.role === 'admin') await Promise.all([loadMembers(), loadTokens()]);
  } catch {
    location.replace('/');
  }
}

document.querySelector('#refresh-members').addEventListener('click', loadMembers);
document.querySelector('#token-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('button[type="submit"]');
  const status = document.querySelector('#token-status');
  submit.disabled = true;
  document.querySelector('#token-secret').hidden = true;
  try {
    const values = new FormData(form);
    const { token } = await tokenRequest('', { label: values.get('label'), days: Number(values.get('days')) });
    const input = document.querySelector('#token-value');
    input.value = token;
    document.querySelector('#token-secret').hidden = false;
    status.textContent = 'Token 已生成，请立即复制保存。';
    form.reset();
    await loadTokens();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

document.querySelector('#copy-token').addEventListener('click', async () => {
  const input = document.querySelector('#token-value');
  const status = document.querySelector('#token-status');
  try {
    await navigator.clipboard.writeText(input.value);
    status.textContent = 'Token 已复制。';
  } catch {
    input.type = 'text';
    input.select();
    status.textContent = '请复制选中的 Token。';
  }
});

document.querySelector('#logout').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST', headers: { 'X-Tester-CSRF': csrfToken } });
  location.replace('/');
});

loadSession();
