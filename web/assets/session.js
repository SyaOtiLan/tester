const accountLink = document.querySelector('#account-link');

(async () => {
if (accountLink) {
  try {
    const response = await fetch('/api/auth/status', { cache: 'no-store' });
    if (response.ok) {
      const identity = await response.json();
      accountLink.textContent = identity.username || '用户中心';
      accountLink.title = identity.did;
      accountLink.setAttribute('aria-label', `用户中心，${identity.username || identity.did}`);
    } else {
      accountLink.textContent = '登录';
      accountLink.href = '/';
    }
  } catch {
    accountLink.textContent = '用户中心';
  }
}
})();
