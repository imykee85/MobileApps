import assert from "node:assert/strict";
import { test } from "node:test";
import { callGuard, MAX_SAME } from "@/lib/call-guard";
import { backToPanel, forgetPanel, leftPanel, takeReopen } from "@/lib/panel-return";
import { pushRegistrar } from "@/lib/push-register";
import { closesOnRelease } from "@/lib/swipe";

const settle = () => new Promise((r) => setTimeout(r, 60));
/** A phone like the real one: asking for its token without one in hand makes it announce the token to the app, every time. */
function phone() {
  const p = { device: "apple-1", asks: 0, sends: [] as string[], fail: false, hear: (_: { data: string }) => {} };
  const ask = async (d?: { data: unknown }) => { p.asks++; if (!d) { const x = p.device; setTimeout(() => p.hear({ data: x })); } return `Expo[${String(d?.data ?? p.device)}]`; };
  const send = async (token: string) => { p.sends.push(token); if (p.fail) throw new Error("429"); };
  const reg = pushRegistrar(ask, send);
  p.hear = (d) => void reg.announce(d);
  return { p, reg };
}
test("registering for alerts sends the token once and stops (build 44 never stopped)", async () => {
  const { p, reg } = phone();
  await reg.start(); await settle();
  assert.deepEqual(p.sends, ["Expo[apple-1]"]);
  assert.ok(p.asks <= 2, `${p.asks} asks`);
});
test("a phone that repeats the same token is ignored, a new token is sent once", async () => {
  const { p, reg } = phone();
  await reg.start(); await settle();
  for (let i = 0; i < 500; i++) p.hear({ data: "apple-1" });
  p.hear({ data: "apple-2" }); p.hear({ data: "apple-2" }); await settle();
  assert.deepEqual(p.sends, ["Expo[apple-1]", "Expo[apple-2]"]);
});
test("a refusing server is not hammered", async () => {
  const { p, reg } = phone(); p.fail = true;
  await reg.start(); for (let i = 0; i < 100; i++) { p.hear({ data: `t${i}` }); await Promise.resolve(); } await settle();
  assert.ok(p.sends.length <= 5, `${p.sends.length} sends`);
});
test("any request that repeats without end is held back on the phone", () => {
  let at = 0; const may = callGuard(MAX_SAME, 60_000, () => at);
  let out = 0; for (let i = 0; i < 38_800; i++) if (may("POST", "/api/push/register")) out++;
  assert.equal(out, MAX_SAME);
  assert.equal(may("GET", "/api/credits"), true, "other requests still go out");
  at = 60_001; assert.equal(may("POST", "/api/push/register"), true, "and it works again a minute later");
});
test("ordinary use is never held back", () => {
  let at = 0; const may = callGuard(MAX_SAME, 60_000, () => at);
  for (; at < 600_000; at += 4000) for (let screen = 0; screen < 4; screen++) assert.equal(may("GET", "/api/generations?limit=100"), true); // four screens watching one list
});
test("Back from the account panel's pages goes to the screen it was opened on, with the panel open", () => {
  leftPanel("/image", "/settings");
  assert.equal(takeReopen("/image"), false, "not before Back");
  assert.equal(backToPanel("/settings"), "/image");
  assert.equal(takeReopen("/video"), false);
  assert.equal(takeReopen("/image"), true); assert.equal(takeReopen("/image"), false, "once");
  leftPanel("/canvas?c=1", "/settings"); leftPanel("/settings", "/portfolio");
  assert.equal(backToPanel("/portfolio"), "/settings"); assert.equal(backToPanel("/settings"), "/canvas?c=1"); assert.equal(takeReopen("/canvas"), true);
  assert.equal(backToPanel("/settings"), null);
  leftPanel("/", "/support"); forgetPanel(); assert.equal(backToPanel("/support"), null);
});
test("a short pull or a flick closes a panel, a small nudge does not", () => {
  assert.equal(closesOnRelease(70, 0), true); assert.equal(closesOnRelease(20, 600), true);
  assert.equal(closesOnRelease(20, 100), false); assert.equal(closesOnRelease(90, -400), false);
});
