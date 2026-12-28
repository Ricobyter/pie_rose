/**
 * The finished rose flattened to two dimensions, for browsers without WebGL:
 * the same digits in the same places, seen from the hero view.
 */
import { HERO_VIEW, orbitPosition, ROSE_FOV } from "./roseCamera.ts";
import { createRose } from "./roseGeometry.ts";

export interface StillDigit {
  digit: number;
  /** SVG matrix placing a unit-height figure */
  transform: string;
  /** Index into the theme's rose colours, from 1 */
  colour: number;
  opacity: number;
}

export function createRoseStill(count = 2200, distance = 8) {
  const rose = createRose(count);
  const eye = orbitPosition(HERO_VIEW.polar, HERO_VIEW.azimuth, 1);
  const length = Math.hypot(eye[0], eye[2]);
  const right = [eye[2] / length, 0, -eye[0] / length];
  const up = [
    eye[1] * right[2] - eye[2] * right[1],
    eye[2] * right[0] - eye[0] * right[2],
    eye[0] * right[1] - eye[1] * right[0],
  ];
  const scale = 100 / Math.tan((ROSE_FOV * Math.PI) / 360) / distance;
  const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };

  const digits = Array.from({ length: count }, (_, i) => {
    const p = rose.positions.subarray(i * 3, i * 3 + 3);
    const r = rose.right.subarray(i * 3, i * 3 + 3);
    const u = rose.up.subarray(i * 3, i * 3 + 3);
    const depth = distance - dot(p, eye);
    const zoom = (scale * distance) / depth;
    const x = dot(p, right) * zoom;
    const y = -dot(p, up) * zoom;
    // Turn towards the viewer, as the 3D rose does, so nothing reads mirrored.
    const facing = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
    const side = dot(facing, eye) < 0 ? -1 : 1;
    const size = rose.sizes[i] * zoom;
    const matrix = [
      dot(r, right) * side * size,
      -dot(r, up) * side * size,
      -dot(u, right) * size,
      dot(u, up) * size,
      x,
      y,
    ];
    bounds.left = Math.min(bounds.left, x - size);
    bounds.right = Math.max(bounds.right, x + size);
    bounds.top = Math.min(bounds.top, y - size);
    bounds.bottom = Math.max(bounds.bottom, y + size);

    const near = Math.min(Math.max((distance + 1.2 - depth) / 2.4, 0), 1);
    const rim = rose.rims[i];
    return {
      depth,
      digit: rose.digits[i],
      transform: `matrix(${matrix.map((n) => n.toFixed(2)).join(" ")})`,
      colour: rim ? 3 + (i % 5 === 0 ? 1 : 0) : rose.tones[i] < 0.3 ? 1 : 2,
      opacity: +((0.3 + 0.7 * near) * (rim ? 1 : 0.35 + 0.55 * rose.heights[i])).toFixed(2),
    };
  });

  digits.sort((a, b) => b.depth - a.depth);
  return {
    digits: digits as StillDigit[],
    viewBox: [bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top]
      .map((n) => n.toFixed(1))
      .join(" "),
  };
}
