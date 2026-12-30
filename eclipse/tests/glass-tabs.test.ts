import assert from "node:assert/strict";
import { test } from "node:test";
import { nearestSlot, slotAt } from "@/lib/glass-tabs";

const slots = [{ x: 4, w: 60 }, { x: 66, w: 100 }, { x: 168, w: 50 }];
test("letting go picks the nearest choice, wherever the finger is", () => {
  assert.equal(nearestSlot(slots, 30), 0);
  assert.equal(nearestSlot(slots, 110), 1);
  assert.equal(nearestSlot(slots, 900), 2);
  assert.equal(nearestSlot(slots, -50), 0);
  assert.equal(nearestSlot([undefined, undefined], 10), -1);
});
test("the glass fits each choice exactly and stays on the bar", () => {
  for (const s of slots) assert.deepEqual(slotAt(slots, s.x + s.w / 2), s);
  assert.deepEqual(slotAt(slots, -100), slots[0]);
  assert.deepEqual(slotAt(slots, 999), slots[2]);
  const half = slotAt(slots, (34 + 116) / 2);
  assert.equal(half.w, 80);
  assert.deepEqual(slotAt([slots[0]], 500), slots[0]);
});
