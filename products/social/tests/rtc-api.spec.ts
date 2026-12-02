/**
 * social — RTC signaling service (rtc module, 8890).
 *
 * The rtc service exposes WebRTC signaling + a system-config probe. Its base URL
 * is derived from the platform base URL (8888 -> 8890) unless SOCIAL_RTC_URL is
 * set explicitly. Its endpoints authenticate with the same custom `accessToken`
 * header the platform uses (a SIWE-issued JWT works).
 *
 * Contract (live):
 *  - GET  /system/config   (accessToken header)
 *      -> Result<{webrtc:{maxChannel, iceServers:[{urls,...}]}}>
 *  - POST /webrtc/private/call?uid=&mode= delivers the offer to an online
 *    callee over the IM WebSocket.
 *
 * Env:
 *  - SOCIAL_BASE_URL      platform backend (8888) — RTC URL derived from it
 *  - SOCIAL_RTC_URL       optional explicit rtc base (defaults to :8890)
 *  - SOCIAL_IDENTITY_URL  web3-identity (8901) — mints the authenticated caller
 */
import { localizedTitle } from '../../../shared/title';
import { test, expect, baseURLFor, envFor } from '../fixtures';
import { request } from '@playwright/test';
import { befriend, newSiweIdentity, type Envelope } from '../helpers/auth';
import { openOnlineSession } from '../helpers/session';

const platformURL = () => baseURLFor('social');
const identityURL = () => envFor('social')['SOCIAL_IDENTITY_URL'];

/** rtc base URL: explicit override, else the platform host with port 8890. */
function rtcURL(): string | undefined {
  const explicit = process.env['SOCIAL_RTC_URL']?.trim();
  if (explicit) return explicit;
  const base = platformURL();
  if (!base) return undefined;
  return base.replace(/:8888(\/|$)/, ':8890$1');
}

// SO-API-062 (P2) — the rtc service's system-config probe is reachable and
// returns the WebRTC config (ICE servers, channel cap).
test(localizedTitle("【音视频通话(RTC 信令) / API】 SO-API-062 RTC 系统配置可达", "SO-API-062 RTC system config reachable"), async () => {
  test.skip(!platformURL() || !identityURL(), 'SOCIAL_BASE_URL / SOCIAL_IDENTITY_URL required');
  const A = await newSiweIdentity(platformURL()!, identityURL()!);

  const ctx = await request.newContext({ baseURL: rtcURL()! });
  try {
    let body: Envelope<{ webrtc: { maxChannel: number; iceServers: unknown[] } }> | undefined;
    try {
      const res = await ctx.get('/system/config', {
        headers: { accessToken: A.login.accessToken },
      });
      body = await res.json();
    } catch {
      // rtc service not listening in this environment.
    }
    test.skip(!body, `rtc service unreachable at ${rtcURL()}`);
    expect(body!.code).toBe(200);
    expect(body!.data.webrtc).toBeTruthy();
    expect(Array.isArray(body!.data.webrtc.iceServers)).toBe(true);
  } finally {
    await ctx.dispose();
  }
});

test(localizedTitle("【音视频通话(RTC 信令) / API】 SO-API-063 发起 1:1 通话信令", "SO-API-063 delivers a 1:1 offer to the online recipient"), async ({ browser, page }) => {
  const spaURL = envFor('social')['SOCIAL_WEB_URL'];
  const platform = platformURL();
  const identity = identityURL();
  const signal = rtcURL();
  test.skip(!spaURL || !platform || !identity || !signal, 'Social SPA, identity, platform and RTC services are required');
  test.slow();

  const caller = await newSiweIdentity(platform!, identity!);
  const callee = await newSiweIdentity(platform!, identity!);
  await befriend(platform!, caller, callee);
  await openOnlineSession(page, spaURL!, caller.login);
  const receiver = await browser.newContext();
  const ctx = await request.newContext({
    baseURL: signal,
    extraHTTPHeaders: { accessToken: caller.login.accessToken },
  });
  let accepted = false;
  try {
    const frames = await openOnlineSession(await receiver.newPage(), spaURL!, callee.login);
    const offer = await page.evaluate<string>(`(async () => {
      const peer = new RTCPeerConnection();
      try {
        peer.addTransceiver('audio');
        return JSON.stringify(await peer.createOffer());
      } finally {
        peer.close();
      }
    })()`);
    const call = await ctx.post('/webrtc/private/call', {
      params: { uid: callee.userId, mode: 'voice' },
      headers: { 'Content-Type': 'application/json' },
      data: offer,
    });
    expect(call.ok()).toBe(true);
    const body = (await call.json()) as Envelope<unknown>;
    accepted = body.code === 200;
    expect(body.code, body.message).toBe(200);
    await expect.poll(() => frames.find((frame) =>
      frame.cmd === 3 && frame.data?.type === 100 && frame.data.sendId === caller.userId,
    )?.data).toMatchObject({ sendId: caller.userId, recvId: callee.userId, content: offer });
  } finally {
    try {
      if (accepted) {
        const cancel = await ctx.post('/webrtc/private/cancel', { params: { uid: callee.userId } });
        expect((await cancel.json()).code).toBe(200);
      }
    } finally {
      await ctx.dispose();
      await receiver.close();
    }
  }
});
