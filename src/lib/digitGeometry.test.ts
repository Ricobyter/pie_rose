import assert from "node:assert/strict";
import { test } from "node:test";
import type { BufferGeometry } from "three";
import { createDigitGeometry, DIGIT_THICKNESS, type DigitDetail } from "./digitGeometry.ts";

const make = (detail: DigitDetail) =>
  Array.from({ length: 10 }, (_, d) => createDigitGeometry(d, detail));
const full = make("full");
const lite = make("lite");

const triangles = (geometry: BufferGeometry) => geometry.index!.count / 3;

function faceKinds(geometry: BufferGeometry) {
  const normals = geometry.getAttribute("normal");
  return new Set(
    Array.from({ length: normals.count }, (_, i) => {
      const z = normals.getZ(i);
      return z > 0.99 ? "front" : z < -0.1 ? "back" : Math.abs(z) < 0.1 ? "side" : "bevel";
    }),
  );
}

test("every digit is a solid with the same real thickness at both levels", () => {
  for (const geometry of [...full, ...lite]) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    // The back face is never built, so only the side walls reach behind it.
    assert.ok(max.z - min.z > 0.85 * DIGIT_THICKNESS && max.z - min.z <= DIGIT_THICKNESS + 1e-5);
    assert.ok(Math.abs(max.z - DIGIT_THICKNESS / 2) < 1e-5);
    assert.ok(max.y - min.y > 0.9, "about one figure high");
    assert.ok(geometry.getAttribute("position").array.every(Number.isFinite));
  }
});

test("full detail has front, side and bevel faces; lite has no bevel", () => {
  for (const geometry of full) assert.deepEqual(faceKinds(geometry), new Set(["front", "side", "bevel"]));
  for (const geometry of lite) assert.deepEqual(faceKinds(geometry), new Set(["front", "side"]));
});

test("tumbling digits are closed solids with a back face", () => {
  for (let d = 0; d < 10; d++) {
    const solid = createDigitGeometry(d, "lite", true);
    assert.deepEqual(faceKinds(solid), new Set(["front", "back", "side"]));
    assert.ok(triangles(solid) > triangles(lite[d]));
  }
});

test("front faces do not fill the counters", () => {
  // Ink area of the front face, relative to its bounding box.
  for (const [i, geometry] of [...full, ...lite].entries()) {
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    const index = geometry.index!;
    let area = 0;
    for (let t = 0; t < index.count; t += 3) {
      const [a, b, c] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      if (normal.getZ(a) < 0.99) continue;
      const ax = position.getX(b) - position.getX(a);
      const ay = position.getY(b) - position.getY(a);
      const bx = position.getX(c) - position.getX(a);
      const by = position.getY(c) - position.getY(a);
      area += Math.abs(ax * by - ay * bx) / 2;
    }
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    const coverage = area / ((max.x - min.x) * (max.y - min.y));
    assert.ok(coverage > 0.1 && coverage < 0.6, `digit ${i % 10}: ${coverage.toFixed(2)}`);
  }
});

test("stays within the triangle budget", () => {
  for (const geometry of full) assert.ok(triangles(geometry) <= 400, `${triangles(geometry)}`);
  for (const geometry of lite) assert.ok(triangles(geometry) <= 160, `${triangles(geometry)}`);
});
