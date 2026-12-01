/**
 * Browser session seeding for social SPA e2e.
 *
 * The SPA reads its JWT from `sessionStorage.accessToken` (and refreshes via
 * `sessionStorage.refreshToken`). Seeding these before the app boots lets a
 * test land directly on an authenticated `#/home/...` route, bypassing the
 * wallet / passport login UI. The token must be a *real* JWT — Home.vue calls
 * `GET /user/self` on mount, and a 400 (未登录) hard-redirects back to `/`.
 */
import { expect, type Page } from '@playwright/test';
import type { LoginVO } from './auth';

/** Inject accessToken/refreshToken into sessionStorage before the first load.
 *
 * The seed runs exactly once (guarded by a localStorage sentinel that survives
 * the app's own `sessionStorage.removeItem` on logout). Without the guard,
 * `addInitScript` would re-run on the post-logout full-page reload
 * (`location.href = "/"`) and re-seed the token, masking the logout redirect. */
export async function seedSession(page: Page, login: LoginVO): Promise<void> {
  await page.addInitScript(
    ([access, refresh]) => {
      if (localStorage.getItem('__e2e_seeded__')) return;
      localStorage.setItem('__e2e_seeded__', '1');
      sessionStorage.setItem('accessToken', access);
      sessionStorage.setItem('refreshToken', refresh);
    },
    [login.accessToken, login.refreshToken] as const,
  );
}

interface SignalFrame {
  cmd: number;
  data?: { type: number; sendId: number; recvId: number; content: string };
}

/** Launch the real SPA and record server frames from its authenticated IM connection. */
export async function openOnlineSession(page: Page, spaURL: string, login: LoginVO, route = '/home/chat') {
  const frames: SignalFrame[] = [];
  page.on('websocket', (socket) => {
    if (new URL(socket.url()).pathname !== '/im') return;
    socket.on('framereceived', ({ payload }) => {
      const frame = JSON.parse(payload.toString()) as SignalFrame;
      frames.push(frame);
    });
  });
  await seedSession(page, login);
  await page.goto(`${spaURL}/#${route}`);
  await expect.poll(() => frames.some((frame) => frame.cmd === 0), {
    message: 'The IM server acknowledges the SPA WebSocket login',
    timeout: 20_000,
  }).toBe(true);
  return frames;
}
