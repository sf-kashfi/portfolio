import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { expressions, faceSource, grabExpression, insidePortraitMask, registration, rig } from "./portrait-rig.ts";

test("each expression has a registered WebP with the exact public filename", () => {
  const files = readdirSync(new URL("../../public/faces/", import.meta.url));
  const keys = Object.keys(expressions);
  assert.deepEqual(files.filter((file) => file.endsWith(".webp")).sort(), keys.map((key) => key + ".webp").sort());
  for (const key of keys) {
    assert.equal(faceSource(key), `/faces/${key}.webp`);
    assert.ok(registration[key].every(Number.isInteger));
  }
});

test("grab regions follow the WebP hairline, ears, cheeks and jaw", () => {
  // Independent sample points in the original 1024px neutral image.
  const samples = {
    g_ouch: [[495, 100], [374, 232], [334, 501], [736, 487], [325, 713], [777, 799]],
    g_squish: [[414, 507], [646, 499]],
    g_grimace: [[480, 263], [439, 411], [528, 502], [533, 568], [529, 677], [530, 761]],
  };
  for (const [expression, points] of Object.entries(samples)) {
    for (const [x, y] of points) assert.equal(grabExpression(x / 1024, y / 1024), expression, `${x},${y}`);
  }
  const { nose } = rig;
  assert.ok(Math.hypot(nose.x - 528 / 1024, nose.y - 502 / 1024) < nose.r);
  assert.ok(Math.hypot(nose.x - 533 / 1024, nose.y - 568 / 1024) > nose.r);
});

test("the crown clears the disc and the shirt extends beyond its lower clip", () => {
  const { portrait, backdrop } = rig;
  const stageY = (row) => portrait.y + row / 1024 * portrait.scale;
  assert.ok(stageY(38) > 0 && stageY(38) < backdrop.y - backdrop.r);
  assert.ok(insidePortraitMask(0.5, stageY(38)));
  assert.ok(insidePortraitMask(0.5, stageY(920)));
  assert.ok(!insidePortraitMask(0.5, stageY(1004)));
  assert.ok(!insidePortraitMask(0.17, stageY(920)));
  assert.ok(!insidePortraitMask(0.83, stageY(920)));
});
