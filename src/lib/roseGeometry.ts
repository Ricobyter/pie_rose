/**
 * Procedural rose whose visible structure is the digits of π.
 * Pure mathematics: no React, no Three.js, deterministic for a given count.
 *
 * Flower space: y is the flower's axis, units are arbitrary (radius ≈ 1.8).
 * Each petal is a parametric surface S(u, v):
 *   u ∈ [-1, 1] across the petal, v ∈ [0, 1] from its base to its tip.
 */
import { getPiDecimals } from "./piDigits.ts";
import { createRandom } from "./random.ts";

export type Vec3 = [number, number, number];

export interface Petal {
  /** 0 at the heart → 1 at the outermost petal */
  t: number;
  region: "heart" | "inner" | "middle" | "outer";
  /** Direction around the flower axis, radians */
  azimuth: number;
  length: number;
  halfWidth: number;
  /** Surface point */
  at: (u: number, v: number) => Vec3;
}

export interface RoseGeometry {
  count: number;
  /** The digit at each index: index 0 is the leading "3" */
  digits: Uint8Array;
  /** xyz per digit */
  positions: Float32Array;
  /** Unit tangent across the petal (the digit's "right"), xyz per digit */
  right: Float32Array;
  /** Unit tangent towards the petal tip (the digit's "up"), xyz per digit */
  up: Float32Array;
  /** Height of the digit's figure in flower units */
  sizes: Float32Array;
  /** Petal t, for colour */
  tones: Float32Array;
  /** v, for shading the base of each petal */
  heights: Float32Array;
  /** 1 on a petal's rim, else 0 */
  rims: Float32Array;
  petalIndex: Uint16Array;
  petals: Petal[];
  /** Radius of the sphere around the origin containing every digit */
  radius: number;
}

export const PETAL_COUNT = 32;
/** The innermost petals, built as nested shells that form the closed bud. */
const HEART_PETALS = 8;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const DEGREES = Math.PI / 180;
const SPINE_STEPS = 48;

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (from: number, to: number, x: number) => {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const lengthOf = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const normalize = (a: Vec3): Vec3 => {
  const size = lengthOf(a) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
};

function createPetal(index: number, random: () => number): Petal {
  const t = index / (PETAL_COUNT - 1);
  const vary = (amount: number) => (random() - 0.5) * 2 * amount;
  const heart = index < HEART_PETALS;
  const region = heart ? "heart" : t < 0.48 ? "inner" : t < 0.72 ? "middle" : "outer";

  const azimuth = index * GOLDEN_ANGLE + vary(0.14);
  const shell = 0.085 + index * 0.038;
  const length = heart ? 0.76 + index * 0.022 : mix(1.05, 1.65, t) * (1 + vary(0.07));
  const halfWidth = heart ? shell * 2.3 : mix(0.58, 1.1, t) * (1 + vary(0.08));
  // Spine inclination from the flower axis: leaves the base, rises, curls out.
  const baseAngle = mix(34, 92, t) * DEGREES;
  const openAngle = (mix(-20, 46, t ** 1.4) + vary(5)) * DEGREES;
  const curl = (mix(0, 64, t ** 2.4) + vary(8)) * DEGREES;
  const baseRadius = mix(0.24, 0.3, t);
  const baseHeight = heart ? 0.36 : mix(0.5, -0.18, t ** 0.7);
  const cup = mix(1.05, 0.6, t);
  const ruffle = heart ? 0 : mix(0.006, 0.03, t);
  const rufflePhase = random() * Math.PI * 2;

  // The spine in the (radius, height) plane. Heart petals share one bulb shape
  // at growing radii, so they nest without cutting through each other. The
  // rest integrate an inclination that changes from base to tip.
  const bulb = (v: number) => shell * Math.sin(Math.PI * (0.2 + 0.62 * v));
  const radii = [heart ? bulb(0) : baseRadius];
  const heights = [baseHeight];
  for (let i = 1; i <= SPINE_STEPS; i++) {
    if (heart) {
      radii.push(bulb(i / SPINE_STEPS));
      heights.push(baseHeight + (length * i) / SPINE_STEPS);
      continue;
    }
    const v = (i - 0.5) / SPINE_STEPS;
    const angle = mix(baseAngle, openAngle, smooth(0, 0.55, v)) + curl * smooth(0.6, 1, v);
    radii.push(radii[i - 1] + (Math.sin(angle) * length) / SPINE_STEPS);
    heights.push(heights[i - 1] + (Math.cos(angle) * length) / SPINE_STEPS);
  }

  const cos = Math.cos(azimuth);
  const sin = Math.sin(azimuth);

  const at = (u: number, v: number): Vec3 => {
    const s = clamp01(v) * SPINE_STEPS;
    const i = Math.min(Math.floor(s), SPINE_STEPS - 1);
    const spineRadius = mix(radii[i], radii[i + 1], s - i);
    const spineHeight = mix(heights[i], heights[i + 1], s - i);

    // Outline: narrow claw, broad shoulders, rounded tip.
    const shoulder = clamp01((v - 0.72) / 0.28);
    const width =
      halfWidth *
      (0.2 + 0.8 * Math.sin(Math.min(v / 0.72, 1) * (Math.PI / 2))) *
      Math.sqrt(1 - 0.62 * shoulder * shoulder);

    // Cup the petal around a circle; the wrap angle is capped for the heart.
    const curvature = Math.max(spineRadius, 0.04) / (heart ? 1 : cup);
    const wrap = u * Math.min(width / curvature, 2.3);

    // Outer petals fold their sides back and ripple; the heart spirals.
    const radial =
      spineRadius -
      curvature * (1 - Math.cos(wrap)) +
      0.22 * t * t * u * u * v * v +
      ruffle * Math.sin(u * 7 + rufflePhase) * v ** 3 +
      (heart ? 0.016 * u : 0.05 * (1 - t) * u);
    const tangential = curvature * Math.sin(wrap);
    const height =
      spineHeight -
      0.2 * length * u * u * v ** 4 - // rounded corners
      0.05 * length * Math.exp(-22 * u * u) * v ** 10; // notch

    return [radial * cos - tangential * sin, height, radial * sin + tangential * cos];
  };

  return { t, region, azimuth, length, halfWidth, at };
}

/** Splits `total` in proportion to `weights`, summing exactly to `total`. */
function apportion(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => (w * total) / sum);
  const counts = exact.map(Math.floor);
  const short = total - counts.reduce((a, b) => a + b, 0);
  exact
    .map((value, i) => [value - counts[i], i])
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .slice(0, short)
    .forEach(([, i]) => counts[i]++);
  return counts;
}

function surfaceArea(petal: Petal, steps = 14): number {
  let area = 0;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < steps; j++) {
      const u = -1 + (2 * i) / steps;
      const v = j / steps;
      const a = petal.at(u, v);
      const b = petal.at(u + 2 / steps, v);
      const c = petal.at(u, v + 1 / steps);
      area += lengthOf(cross(subtract(b, a), subtract(c, a)));
    }
  }
  return area;
}

type Parameter = [u: number, v: number];

/** `count` parameters evenly spaced by 3D distance along a path on the petal. */
function spaceAlong(petal: Petal, path: Parameter[], count: number): Parameter[] {
  if (count < 1) return [];
  const distance = distancesAlong(petal, path);
  const total = distance[distance.length - 1];
  let i = 1;
  return Array.from({ length: count }, (_, n) => {
    const goal = ((n + 0.5) / count) * total;
    while (i < distance.length - 1 && distance[i] < goal) i++;
    const f = (goal - distance[i - 1]) / (distance[i] - distance[i - 1] || 1);
    return [mix(path[i - 1][0], path[i][0], f), mix(path[i - 1][1], path[i][1], f)];
  });
}

/** Running 3D length at each point of a path. */
function distancesAlong(petal: Petal, path: Parameter[]): number[] {
  const points = path.map(([u, v]) => petal.at(u, v));
  const distance = [0];
  for (let i = 1; i < points.length; i++) {
    distance.push(distance[i - 1] + lengthOf(subtract(points[i], points[i - 1])));
  }
  return distance;
}

/** The petal's tangent plane: across the petal, towards its tip, and outwards. */
function frameAt(petal: Petal, u: number, v: number) {
  const e = 0.002;
  const across = subtract(petal.at(u + e, v), petal.at(u - e, v));
  const along = subtract(petal.at(u, v + e), petal.at(u, v - e));
  const right = normalize(across);
  const normal = normalize(cross(across, along));
  return { point: petal.at(u, v), right, normal, up: cross(normal, right) };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Drops places whose figure would sit on top of one already taken. The curved
 * tips and the tight heart squeeze the grid, which spacing alone cannot see.
 */
function withoutCollisions(petal: Petal, slots: Slot[], height: number): Slot[] {
  const taken: ReturnType<typeof frameAt>[] = [];
  // The rim is claimed first, so the outline of a petal stays continuous.
  const kept = new Set(
    [...slots]
      .sort((a, b) => b.rim - a.rim)
      .filter(({ p }) => {
        const frame = frameAt(petal, p[0], p[1]);
        const collides = taken.some((other) => {
          const d = subtract(other.point, frame.point);
          return (
            Math.abs(dot(d, frame.right)) < 0.7 * height &&
            Math.abs(dot(d, frame.up)) < 0.95 * height &&
            Math.abs(dot(d, frame.normal)) < height
          );
        });
        if (!collides) taken.push(frame);
        return !collides;
      }),
  );
  return slots.filter((slot) => kept.has(slot));
}

const line = (from: Parameter, to: Parameter, steps = 24): Parameter[] =>
  Array.from({ length: steps + 1 }, (_, i) => [
    mix(from[0], to[0], i / steps),
    mix(from[1], to[1], i / steps),
  ]);

/** Linear interpolation of `ys` over the ascending `xs`. */
function sample(xs: number[], ys: number[], x: number): number {
  let i = 1;
  while (i < xs.length - 1 && xs[i] < x) i++;
  return mix(ys[i - 1], ys[i], clamp01((x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1)));
}

/** Room each digit is given, in figure heights. Figures are about 0.66 wide. */
const PITCH_ACROSS = 0.86;
const PITCH_ALONG = 1.14;
/** From the rim to the nearest inner digit, in pitches: the dark line under it */
const GUTTER_ALONG = 1.08;
const GUTTER_ACROSS = 1.05;
/** Bounds of the digits on a petal */
const RIM_U = 0.94;
const RIM_V = 0.95;
const BASE_V = 0.08;
const SIDE_V = 0.3;

interface Slot {
  p: Parameter;
  rim: number;
}

/**
 * Returns a function listing the places on a petal for digits of a given height:
 * rows from base to tip, then the rim. A dark gutter separates the two, so the
 * rim reads as the outline of its petal.
 */
function petalSlots(petal: Petal): (height: number) => Slot[] {
  const spine = line([0, BASE_V], [0, RIM_V], 40);
  const spineV = spine.map(([, v]) => v);
  const spineDistance = distancesAlong(petal, spine);
  const widthV = line([0, BASE_V], [0, RIM_V], 20).map(([, v]) => v);
  const widths = widthV.map((v) => distancesAlong(petal, line([-RIM_U, v], [RIM_U, v])).at(-1)!);
  const top = line([-RIM_U, RIM_V], [RIM_U, RIM_V]);
  const sides = [-RIM_U, RIM_U].map((u) => line([u, SIDE_V], [u, RIM_V]));
  const topLength = distancesAlong(petal, top).at(-1)!;
  const sideLengths = sides.map((side) => distancesAlong(petal, side).at(-1)!);

  return (height) => {
    const across = height * PITCH_ACROSS;
    const along = height * PITCH_ALONG;
    const slots: Slot[] = [];

    // Rows run from the base right up to the gutter, and columns from gutter to
    // gutter, so no band of the petal is left bare.
    const room = spineDistance.at(-1)! - GUTTER_ALONG * along;
    const rows = room < 0 ? 0 : Math.floor(room / along) + 1;
    for (let r = 0; r < rows; r++) {
      const v = sample(spineDistance, spineV, rows > 1 ? (r / (rows - 1)) * room : room / 2);
      const width = sample(widthV, widths, v);
      const span = width - 2 * GUTTER_ACROSS * across;
      if (span < 0) continue;
      const columns = Math.floor(span / across) + 1;
      // spaceAlong centres each digit in a cell: widen the path by one cell.
      const u = columns > 1 ? (RIM_U * span * columns) / (width * (columns - 1)) : RIM_U * 0.5;
      for (const p of spaceAlong(petal, line([-u, v], [u, v]), columns)) {
        slots.push({ p, rim: 0 });
      }
    }

    const edge = (path: Parameter[], length: number, pitch: number) => {
      for (const p of spaceAlong(petal, path, Math.floor(length / pitch))) {
        slots.push({ p, rim: 1 });
      }
    };
    // Digits stand upright, so they need more room up the sides than along the top.
    edge(sides[0], sideLengths[0], along);
    edge(top, topLength, across);
    edge([...sides[1]].reverse(), sideLengths[1], along);

    return slots;
  };
}

/** Exactly `count` digits on a petal, as large as will fit (up to `limit`). */
function layOutPetal(petal: Petal, count: number, limit: number) {
  const slotsFor = petalSlots(petal);
  let low = 0.004;
  let high = limit;
  if (slotsFor(limit).length >= count) low = limit;
  for (let i = 0; i < 14 && low < limit; i++) {
    const middle = (low + high) / 2;
    if (slotsFor(middle).length >= count) low = middle;
    else high = middle;
  }

  // Collision tests cost more than the search, so they run on its result, which
  // shrinks a little at a time until every digit has a place.
  let slots = withoutCollisions(petal, slotsFor(low), low);
  while (slots.length < count) {
    low *= 0.98;
    slots = withoutCollisions(petal, slotsFor(low), low);
  }

  // Spare places are dropped evenly from across the whole petal, never from one
  // end of it, and the rim is kept whole.
  const kept = new Set(
    slots
      .map((slot, i) => ({ slot, key: slot.rim * 10 + ((i * 0.618034) % 1) }))
      .sort((a, b) => b.key - a.key)
      .slice(0, count)
      .map(({ slot }) => slot),
  );
  return { height: low, slots: slots.filter((slot) => kept.has(slot)) };
}

export function createRose(count: number): RoseGeometry {
  if (!Number.isInteger(count) || count < PETAL_COUNT * 8) {
    throw new RangeError(`count must be an integer of at least ${PETAL_COUNT * 8}`);
  }

  const random = createRandom(1618);
  const petals = Array.from({ length: PETAL_COUNT }, (_, i) => createPetal(i, random));
  const areas = petals.map((petal) => surfaceArea(petal));
  // Digits follow area, so every petal is covered alike; the nested heart,
  // seen through itself, gets very slightly fewer.
  const perPetal = apportion(count, petals.map((p, i) => areas[i] * mix(0.92, 1, smooth(0, 0.5, p.t))));
  // Only guards against absurd sizes: each petal normally fills before this.
  const limit = 1.3 * Math.sqrt(areas.reduce((a, b) => a + b, 0) / count);

  const geometry: RoseGeometry = {
    count,
    digits: Uint8Array.from(`3${getPiDecimals(count - 1)}`, Number),
    positions: new Float32Array(count * 3),
    right: new Float32Array(count * 3),
    up: new Float32Array(count * 3),
    sizes: new Float32Array(count),
    tones: new Float32Array(count),
    heights: new Float32Array(count),
    rims: new Float32Array(count),
    petalIndex: new Uint16Array(count),
    petals,
    radius: 0,
  };

  let index = 0;
  petals.forEach((petal, k) => {
    const { height, slots } = layOutPetal(petal, perPetal[k], limit);

    for (const { p: [u, v], rim } of slots) {
      const { point, right, normal, up } = frameAt(petal, u, v);
      // A little thickness, so the digits do not lie on a perfect sheet.
      const lift = (random() - 0.5) * 0.02;

      geometry.positions.set(point.map((x, a) => x + normal[a] * lift), index * 3);
      geometry.right.set(right, index * 3);
      geometry.up.set(up, index * 3);
      // Inner digits are a little smaller, so the rim draws each petal's edge.
      geometry.sizes[index] = height * (rim ? 1 : 0.9);
      geometry.tones[index] = petal.t;
      geometry.heights[index] = v;
      geometry.rims[index] = rim;
      geometry.petalIndex[index] = k;
      index++;
    }
  });

  const centre = roseCentre(geometry);
  for (let i = 0; i < count * 3; i++) geometry.positions[i] -= centre[i % 3];
  for (let i = 0; i < count; i++) {
    const [x, y, z] = geometry.positions.subarray(i * 3, i * 3 + 3);
    geometry.radius = Math.max(geometry.radius, Math.hypot(x, y, z));
  }
  geometry.petals = petals.map((petal) => ({
    ...petal,
    at: (u, v) => subtract(petal.at(u, v), centre),
  }));

  return geometry;
}

/** Centre of the digits' bounding box. */
function roseCentre(geometry: RoseGeometry): Vec3 {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  geometry.positions.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  return [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2];
}

const cache = new Map<number, RoseGeometry>();

/**
 * The rose for a count, built once. It is never modified, so replays and the
 * landing screen's warm-up can share it.
 */
export function getRose(count: number): RoseGeometry {
  let rose = cache.get(count);
  if (!rose) cache.set(count, (rose = createRose(count)));
  return rose;
}
