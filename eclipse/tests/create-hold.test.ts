import assert from "node:assert/strict";
import { test } from "node:test";
import { createHold, HOLD_MS, menuBox, PAD, ROW, rowAt } from "@/lib/create-hold";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
function setup() {
  const log: string[] = [];
  const h = createHold({ open: () => log.push("thud"), tick: () => log.push("tick") });
  const box = menuBox({ width: 428, height: 926 }, 34, 4);
  h.menu((x, y) => rowAt(box, x, y, 4), (i) => log.push(`open ${i}`));
  const row = (i: number) => [box.left + 50, box.top + PAD + ROW * i + ROW / 2] as const;
  return { h, log, row };
}
test("hold, slide to a studio and lift: one thud, a tick for each row, and it opens", async () => {
  const { h, log, row } = setup();
  h.down(160, 880); await wait(HOLD_MS + 40);
  assert.equal(h.state().open, true); assert.equal(h.spent(), true);
  h.move(...row(3)); h.move(...row(3)); h.move(...row(1)); h.up();
  assert.deepEqual(log, ["thud", "tick", "tick", "open 1"]);
  assert.equal(h.state().open, false);
});
test("lifting without sliding leaves the menu open", async () => {
  const { h, log } = setup();
  h.down(160, 880); await wait(HOLD_MS + 40); h.move(162, 879); h.up();
  assert.deepEqual(log, ["thud"]); assert.equal(h.state().open, true);
  h.close(); assert.equal(h.state().open, false);
});
test("a tap or a drag along the bar never opens it", async () => {
  const { h, log } = setup();
  h.down(160, 880); h.up(); await wait(HOLD_MS + 40);
  h.down(160, 880); h.move(190, 880); await wait(HOLD_MS + 40); h.up();
  assert.deepEqual(log, []); assert.equal(h.spent(), false);
});
test("the motor is made ready when the finger lands, before the thud", async () => {
  const log: string[] = [];
  const h = createHold({ ready: () => log.push("ready"), open: () => log.push("thud"), tick: () => {} });
  h.down(160, 880); assert.deepEqual(log, ["ready"]);
  await wait(HOLD_MS + 40); assert.deepEqual(log, ["ready", "thud"]); h.close();
});
