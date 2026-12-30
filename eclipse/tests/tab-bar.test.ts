import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { barHidden, litTab, SLOT_PATHS, tabOf, TABS } from "@/lib/tab-bar";

test("every screen belongs to one tab, and pages outside the bar to none", () => {
  const all = TABS.flatMap((t) => t.paths);
  assert.equal(new Set(all).size, all.length);
  assert.equal(tabOf("/image"), "create");
  assert.equal(tabOf("/memory"), "core");
  assert.equal(tabOf(""), "index");
  assert.equal(tabOf("/sign-in"), null);
  for (const p of SLOT_PATHS) assert.equal(tabOf(p), "create");
});
test("the bar hides on the dashboard and account pages only", () => {
  for (const p of ["/", "", "/settings", "/portfolio", "/motion/abc"]) assert.equal(barHidden(p), true, p);
  for (const p of ["/create", "/image", "/library", "/core", "/motion"]) assert.equal(barHidden(p), false, p);
});
test("the bar keeps the tapped tab until its screen opens, then follows the screen", () => {
  assert.equal(litTab("library", "create", "create"), "library");
  assert.equal(litTab(null, "library", "create"), "library");
  assert.equal(litTab(null, null, "core"), "core");
});
test("every icon the phone's bar asks for is there", () => {
  const src = readFileSync("src/components/NativeTabBar.ios.tsx", "utf8");
  const names = [...src.matchAll(/assets\/tabs\/(\w+)\.png/g)].map((m) => m[1]);
  assert.equal(names.length, 4 + SLOT_PATHS.length);
  for (const n of names) assert.ok(existsSync(`assets/tabs/${n}@3x.png`), n);
});
