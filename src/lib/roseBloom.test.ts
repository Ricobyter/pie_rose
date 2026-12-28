import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera, Quaternion, Vector3 } from "three";
import type { FieldSlot } from "./digitFieldLayout";
import { formatPi, getPiDecimals } from "./piDigits.ts";
import { BLOOM_DURATION, createBloomPlan, createBloomSources, fieldDigitIndices } from "./roseBloom.ts";
import { fitDistance, frameRose, HERO_VIEW, orbitPosition, ROSE_FOV } from "./roseCamera.ts";
import { createRose } from "./roseGeometry.ts";

const SIZES = [
  { field: 500, rose: 4200 },
  { field: 320, rose: 2800 },
  { field: 320, rose: 2200 },
];

const slotsFor = (length: number): FieldSlot[] =>
  Array.from({ length }, (_, i) => ({ x: i, baseline: -i, z: 1, fontSize: 20, alpha: 0.9 }));

test("every field digit keeps its identity: place k of the field goes to place k of the rose", () => {
  for (const { field, rose: count } of SIZES) {
    const text = formatPi(field);
    const rose = createRose(count);
    const indices = fieldDigitIndices(text);
    const used = indices.filter((k) => k >= 0);

    assert.equal(used.length, field + 1);
    assert.deepEqual(used, Array.from({ length: field + 1 }, (_, k) => k), "each place exactly once");
    indices.forEach((k, i) => {
      if (k >= 0) assert.equal(rose.digits[k], Number(text[i]), `character ${i}`);
      else assert.equal(text[i], ".");
    });
  }
});

test("the digits added during the bloom continue π", () => {
  const rose = createRose(4200);
  assert.equal(rose.digits.slice(501).join(""), getPiDecimals(4199).slice(500));
});

test("field digits start where they are drawn and the rest at the end of the sequence", () => {
  const text = formatPi(320);
  const slots = slotsFor(text.length);
  const { source, extra } = createBloomSources(text, slots, 4, 2800);

  fieldDigitIndices(text).forEach((k, i) => {
    if (k < 0) return;
    assert.equal(source[k * 4], slots[i].x);
    assert.ok(Math.abs(source[k * 4 + 3] - 13) < 1e-5, "figure height");
    assert.equal(extra[k * 3 + 2], 1);
  });
  for (let k = 321; k < 2800; k++) {
    assert.equal(source[k * 4], slots.at(-1)!.x);
    assert.equal(extra[k * 3 + 2], 0);
  }
});

test("every digit has finished travelling before the bloom ends", () => {
  for (const { field, rose: count } of SIZES) {
    const { timing } = createBloomPlan(createRose(count), field + 1);
    for (let i = 0; i < count; i++) {
      const [leaves, expands, sets, travels] = timing.subarray(i * 4, i * 4 + 4);
      assert.ok(leaves > 0 && expands > 0 && travels > 0);
      assert.ok(sets > leaves, `digit ${i} heads for the rose before it has left`);
      assert.ok(sets + travels < BLOOM_DURATION, `digit ${i} arrives late`);
    }
  }
});

test("inner petals settle before outer ones", () => {
  const rose = createRose(4200);
  const { timing } = createBloomPlan(rose, 501);
  const arrival = (from: number, to: number) => {
    const times: number[] = [];
    rose.petalIndex.forEach((petal, i) => {
      if (petal >= from && petal < to) times.push(timing[i * 4 + 2] + timing[i * 4 + 3]);
    });
    return times.reduce((a, b) => a + b, 0) / times.length;
  };
  assert.ok(arrival(0, 8) + 0.8 < arrival(12, 20));
  assert.ok(arrival(12, 20) + 0.8 < arrival(24, 32));
});

test("the stored orientation is the rose's own, so it lands unmirrored", () => {
  const rose = createRose(2200);
  const { orientation } = createBloomPlan(rose, 321);
  const q = new Quaternion();
  const axis = new Vector3();
  for (let i = 0; i < rose.count; i += 7) {
    q.fromArray(orientation, i * 4);
    for (const [unit, expected] of [[[1, 0, 0], rose.right], [[0, 1, 0], rose.up]] as const) {
      axis.fromArray(unit).applyQuaternion(q);
      assert.ok(axis.distanceTo(new Vector3().fromArray(expected, i * 3)) < 1e-3);
    }
  }
});

test("is deterministic and leaves the rose untouched", () => {
  const rose = createRose(2200);
  const before = rose.positions.slice();
  assert.deepEqual(createBloomPlan(rose, 321), createBloomPlan(rose, 321));
  assert.deepEqual(rose.positions, before);
});

test("the camera fits narrow screens by standing further back", () => {
  assert.ok(fitDistance(1.8, 390, 844) > fitDistance(1.8, 1440, 900));
  assert.ok(Math.abs(Math.hypot(...orbitPosition(40, 20, 7)) - 7) < 1e-9);
});

test("the framed rose clears the caption at every angle, on wide and narrow screens", () => {
  const rose = createRose(2800);
  for (const [width, height, caption] of [[1440, 900, 180], [390, 844, 210], [844, 390, 110], [1920, 1080, 190]]) {
    const { distance, shift } = frameRose(rose.positions, rose.radius, width, height, caption);
    assert.ok(distance >= fitDistance(rose.radius, width, height), "never closer than approved");
    for (let turn = 0; turn < 360; turn += 15) {
      const camera = new PerspectiveCamera(ROSE_FOV, width / height, 0.05, 100);
      camera.position.set(...orbitPosition(HERO_VIEW.polar, HERO_VIEW.azimuth + turn, distance));
      camera.lookAt(0, 0, 0);
      camera.setViewOffset(width, height, 0, shift, width, height);
      camera.updateMatrixWorld();
      const point = new Vector3();
      for (let i = 0; i < rose.count; i++) {
        point.fromArray(rose.positions, i * 3).project(camera);
        const y = ((1 - point.y) / 2) * height;
        assert.ok(y > 0 && y < height - caption, `${width}x${height} turn ${turn}: digit at ${y.toFixed(0)}px`);
        assert.ok(Math.abs(point.x) < 1);
      }
    }
  }
});
