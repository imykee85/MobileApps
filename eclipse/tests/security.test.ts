import assert from "node:assert/strict";
import { test } from "node:test";
import { opened } from "react-native";
import { readKey, writeKey, forgetChats } from "@/lib/chat-sync";
import { API_URL, isServerUrl, serverUrl } from "@/lib/config";
import { forgetHandoffs, handOver, handToCore, takeForCore, takeHandoff } from "@/lib/handoff";
import { routeOf, resumable } from "@/lib/resume";
import { bundledPage, scriptJson, staysHere } from "@/lib/web-page";

test("the sign-in goes to our own server only", () => {
  for (const u of [API_URL, `${API_URL}/api/x`, `${API_URL}?a=1`]) assert.equal(isServerUrl(u), true, u);
  for (const u of [`${API_URL}.evil.com/x`, `${API_URL}@evil.com/x`, `${API_URL}:8443/x`, "//evil.com/x", "https://evil.com", API_URL.replace("https", "http")]) assert.equal(isServerUrl(u), false, u);
});
test("a path cannot leave the server or climb out of its folder", () => {
  assert.equal(serverUrl("/api/projects?x=../y"), `${API_URL}/api/projects?x=../y`);
  for (const p of ["api/x", "", "//evil.com", ".evil.com/x", "@evil.com", "/api/core/tools/../../keys", "/api/%2e%2e/keys", "/api/.%2E/keys", "/api\\..\\keys"]) assert.throws(() => serverUrl(p), p);
});
test("text written into a page cannot end its script", () => {
  const text = "</script><script>alert(1)</script><!--\u2028&";
  const json = scriptJson({ text });
  assert.doesNotMatch(json, /[<>&\u2028]/);
  assert.equal(JSON.parse(json).text, text);
  const { html } = bundledPage({ js: "", data: { theme: '"><script>', accent: '"><script>', text } });
  assert.equal(html.match(/<script>/g)?.length, 2);
});
test("a page stays where it is", () => {
  const top = { isTopFrame: true, navigationType: "other" }, frame = { isTopFrame: false, navigationType: "other" }, tap = { isTopFrame: true, navigationType: "click" };
  assert.equal(staysHere({ url: `${API_URL}/`, ...top }), true);
  assert.equal(staysHere({ url: "about:blank", ...top }), true);
  assert.equal(staysHere({ url: `${API_URL}/api/design/motion/frame`, ...frame }), true);
  for (const url of [`${API_URL}/settings`, "https://evil.com", `${API_URL}.evil.com/`, "tel:123", "sms:1", "eclipse://core"]) assert.equal(staysHere({ url, ...top }), false, url);
  assert.equal(staysHere({ url: "https://evil.com/?data=1", ...frame }), false);
  assert.deepEqual(opened, [], "nothing opens by itself");
  assert.equal(staysHere({ url: "https://example.com/a", ...tap }), false);
  assert.equal(staysHere({ url: "javascript:alert(1)", ...tap }), false);
  assert.deepEqual(opened, ["https://example.com/a"]);
});
test("a restart never repeats a message or replaces typed text", () => {
  assert.equal(routeOf("/core", { start: "make 40 videos", attach: "a", chat: "c1" }), "/core?chat=c1");
  assert.equal(routeOf("/video", { prompt: "x" }), "/video");
  assert.equal(routeOf("/tool/1", { q: "%".repeat(600) }), "/tool/1");
  assert.equal(resumable("/sign-in"), false);
  handToCore({ text: "hi", attach: [] });
  assert.equal(takeForCore()?.text, "hi");
  assert.equal(takeForCore(), null);
});
test("a saved chat that could not be read is never written over", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const puts: string[] = [];
  let answer: () => unknown = () => { throw Object.assign(new Error("refused"), { status: 403 }); };
  const api = { get: async <T,>() => answer() as T, put: async <T,>(_p: string, b?: unknown) => { puts.push((b as { value: string }).value); return {} as T; } };
  assert.equal(await readKey(api, "k", []), null);
  writeKey(api, "k", ["new"]); t.mock.timers.tick(2000);
  assert.deepEqual(puts, []);
  answer = () => ({ value: '["old"]' });
  assert.deepEqual(await readKey(api, "k", []), ["old"]);
  writeKey(api, "k", ["old", "new"]); t.mock.timers.tick(2000);
  assert.deepEqual(puts, ['["old","new"]']);
  writeKey(api, "k", ["last person"]); forgetChats(); t.mock.timers.tick(2000);
  assert.equal(puts.length, 1, "nothing of the last person is saved after they left");
});
test("nothing carried between screens is left for the next person", () => {
  handToCore({ text: "hi", attach: [] }); handOver("video", { prompt: "mine" });
  forgetHandoffs();
  assert.equal(takeForCore(), null); assert.equal(takeHandoff("video"), null);
});
