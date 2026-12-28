import assert from "node:assert/strict";
import { test } from "node:test";
import { getPiDecimals } from "./piDigits.ts";
import { createRose, PETAL_COUNT } from "./roseGeometry.ts";

const COUNT = 4500;
const rose = createRose(COUNT);
const vector = (array: Float32Array, i: number) => Array.from(array.subarray(i * 3, i * 3 + 3));
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

test("digits are π in its original order", () => {
  assert.equal(rose.digits.join(""), `3${getPiDecimals(COUNT - 1)}`);
});

test("is deterministic", () => {
  const again = createRose(COUNT);
  for (const key of ["positions", "right", "up", "sizes", "rims"] as const) {
    assert.deepEqual(again[key], rose[key]);
  }
});

test("fills every petal in sequence, centre outwards", () => {
  assert.equal(new Set(rose.petalIndex).size, PETAL_COUNT);
  for (let i = 1; i < COUNT; i++) assert.ok(rose.petalIndex[i] >= rose.petalIndex[i - 1]);
  assert.deepEqual(new Set(rose.petals.map((p) => p.region)), new Set(["heart", "inner", "middle", "outer"]));
});

test("every value is finite and every position unique", () => {
  for (const array of [rose.positions, rose.right, rose.up, rose.sizes]) {
    assert.ok(array.every(Number.isFinite));
  }
  const keys = new Set(Array.from({ length: COUNT }, (_, i) => vector(rose.positions, i).join()));
  assert.equal(keys.size, COUNT);
});

test("digit orientation is an orthonormal tangent frame", () => {
  for (let i = 0; i < COUNT; i++) {
    const right = vector(rose.right, i);
    const up = vector(rose.up, i);
    assert.ok(Math.abs(Math.hypot(...right) - 1) < 1e-4);
    assert.ok(Math.abs(Math.hypot(...up) - 1) < 1e-4);
    assert.ok(Math.abs(dot(right, up)) < 1e-4);
  }
});

test("neighbouring digits on a petal do not sit on each other", () => {
  let crowded = 0;
  for (let i = 1; i < COUNT; i++) {
    for (let j = i - 1; j >= 0 && rose.petalIndex[j] === rose.petalIndex[i]; j--) {
      const d = vector(rose.positions, j).map((x, a) => x - rose.positions[i * 3 + a]);
      const right = vector(rose.right, i);
      const up = vector(rose.up, i);
      const normal = [
        right[1] * up[2] - right[2] * up[1],
        right[2] * up[0] - right[0] * up[2],
        right[0] * up[1] - right[1] * up[0],
      ];
      const height = rose.sizes[i];
      // Figures are about 0.66 heights wide: closer than this, their ink meets.
      if (Math.abs(dot(d, right)) < 0.6 * height && Math.abs(dot(d, up)) < 0.8 * height && Math.abs(dot(d, normal)) < height) crowded++;
    }
  }
  assert.ok(crowded < COUNT * 0.01, `${crowded} crowded pairs`);
});

test("no band of a petal is left bare", () => {
  const height = rose.sizes.reduce((a, b) => a + b, 0) / COUNT;
  let samples = 0;
  let bare = 0;
  const base = [0, 0];
  rose.petals.forEach((petal, k) => {
    const own = Array.from({ length: COUNT }, (_, i) => i).filter((i) => rose.petalIndex[i] === k);
    for (let a = 0; a <= 12; a++) {
      for (let b = 0; b <= 12; b++) {
        const v = 0.1 + (0.82 * b) / 12;
        const q = petal.at(-0.85 + (1.7 * a) / 12, v);
        const hole = own.every(
          (i) => Math.hypot(...vector(rose.positions, i).map((x, axis) => x - q[axis])) > height,
        );
        samples++;
        if (hole) bare++;
        if (v < 0.35) {
          base[0]++;
          if (hole) base[1]++;
        }
      }
    }
  });
  assert.ok(bare < samples * 0.04, `${((100 * bare) / samples).toFixed(1)}% bare`);
  assert.ok(base[1] < base[0] * 0.09, `${((100 * base[1]) / base[0]).toFixed(1)}% of petal bases bare`);
});

test("the central bud holds only a small share of the digits", () => {
  const heart = rose.petalIndex.filter((k) => rose.petals[k].region === "heart").length;
  assert.ok(heart < COUNT * 0.1, `${heart}`);
});

test("has real depth: it is not a flat disc", () => {
  const extent = [0, 1, 2].map((axis) => {
    const values = Array.from({ length: COUNT }, (_, i) => rose.positions[i * 3 + axis]);
    return Math.max(...values) - Math.min(...values);
  });
  assert.ok(extent[1] > 0.3 * Math.max(extent[0], extent[2]), `extent ${extent}`);
});

test("works across the supported range and rejects tiny counts", () => {
  for (const count of [1000, 3000, 5000, 10_000]) assert.equal(createRose(count).digits.length, count);
  assert.throws(() => createRose(10), RangeError);
});
