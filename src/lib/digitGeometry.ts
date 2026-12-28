/**
 * The ten digits as extruded solids, at two levels of detail. One geometry per
 * digit and level is shared by every instance of it.
 */
import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Path, Shape, Vector2 } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { digitOutlines } from "./digitOutlines.ts";

/** Height of a figure in outline units (em), and its middle above the baseline */
const FIGURE_HEIGHT = 0.65;
const FIGURE_MIDDLE = 0.32;

const DEPTH = 0.105;
const BEVEL_SIZE = 0.008;
const BEVEL_THICKNESS = 0.015;

/** Total thickness, in figure heights */
export const DIGIT_THICKNESS = (DEPTH + 2 * BEVEL_THICKNESS) / FIGURE_HEIGHT;

/**
 * `full` has bevelled edges and the finest outline. `lite` is for digits only a
 * few pixels tall: plain sides and a coarser outline, the same thickness.
 */
export type DigitDetail = "full" | "lite";

/** Allowed deviation from the outline in em, on top of the generator's */
const LITE_TOLERANCE = 0.009;

/** Ramer–Douglas–Peucker on an open run of points */
function simplifyRun(points: Vector2[], tolerance: number): Vector2[] {
  const a = points[0];
  const b = points[points.length - 1];
  const length = a.distanceTo(b);
  let worst = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const distance = length
      ? Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / length
      : p.distanceTo(a);
    if (distance > worst) [worst, index] = [distance, i];
  }
  if (worst <= tolerance) return [a, b];
  return [
    ...simplifyRun(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplifyRun(points.slice(index), tolerance),
  ];
}

function points(flat: number[], detail: DigitDetail): Vector2[] {
  const loop = Array.from(
    { length: flat.length / 2 },
    (_, i) => new Vector2(flat[i * 2], flat[i * 2 + 1]),
  );
  if (detail === "full") return loop;
  // A closed loop is simplified as two halves.
  const closed = [...loop, loop[0]];
  const half = closed.length >> 1;
  return [
    ...simplifyRun(closed.slice(0, half + 1), LITE_TOLERANCE).slice(0, -1),
    ...simplifyRun(closed.slice(half), LITE_TOLERANCE).slice(0, -1),
  ];
}

/**
 * Removes the faces that look backwards. A settled digit always turns to face
 * the viewer, so they can never be seen. A tumbling one needs them: `closed`.
 */
function withoutBack(source: BufferGeometry): BufferGeometry {
  const position = source.getAttribute("position");
  const normal = source.getAttribute("normal");
  const kept: number[] = [];
  for (let i = 0; i < position.count; i += 3) {
    if (normal.getZ(i) > -0.1) kept.push(i, i + 1, i + 2);
  }
  const copy = (attribute: typeof position) =>
    new BufferAttribute(
      Float32Array.from(kept.flatMap((i) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i)])),
      3,
    );
  return new BufferGeometry()
    .setAttribute("position", copy(position))
    .setAttribute("normal", copy(normal));
}

/** Centred on the origin, one figure height = 1 unit, front facing +z. */
export function createDigitGeometry(
  digit: number,
  detail: DigitDetail = "full",
  closed = false,
): BufferGeometry {
  const shapes = digitOutlines[digit].map(({ outer, holes }) => {
    const shape = new Shape(points(outer, detail));
    shape.holes.push(...holes.map((hole) => new Path(points(hole, detail))));
    return shape;
  });

  const bevelled = detail === "full";
  const extruded = new ExtrudeGeometry(shapes, {
    depth: bevelled ? DEPTH : DEPTH + 2 * BEVEL_THICKNESS,
    curveSegments: 1,
    bevelEnabled: bevelled,
    bevelThickness: BEVEL_THICKNESS,
    bevelSize: BEVEL_SIZE,
    // Bevel inwards, so strokes keep the typeface's weight.
    bevelOffset: -BEVEL_SIZE,
    bevelSegments: 1,
  });

  extruded.computeBoundingBox();
  const { min, max } = extruded.boundingBox!;
  extruded.translate(-(min.x + max.x) / 2, -FIGURE_MIDDLE, -(min.z + max.z) / 2);
  extruded.scale(1 / FIGURE_HEIGHT, 1 / FIGURE_HEIGHT, 1 / FIGURE_HEIGHT);

  // Indexing lets the GPU shade each shared corner once.
  const faces = closed ? extruded : withoutBack(extruded);
  // Only position and normal are used; dropping uv lets more corners merge.
  faces.deleteAttribute("uv");
  const geometry = mergeVertices(faces);
  extruded.dispose();
  return geometry;
}
