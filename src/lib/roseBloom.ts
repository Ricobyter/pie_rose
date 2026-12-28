/**
 * The plan for turning the digit field into the rose: which digit goes where,
 * when it leaves and arrives, and how it travels. Pure and deterministic; the
 * vertex shader in components/scene/roseShader.ts only interpolates it.
 *
 * Mapping rule: the field and the rose both hold π in order, so the k-th digit
 * of the field flies to the k-th place of the rose. The rose's later places are
 * filled by digits born from the end of the field, continuing the sequence.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import type { FieldSlot } from "./digitFieldLayout";
import { createRandom } from "./random.ts";
import { TIMING } from "./timing.ts";
import type { RoseGeometry } from "./roseGeometry.ts";

/** Seconds from the still field to the finished rose */
export const BLOOM_DURATION = TIMING.bloom;

const CLOUD_ARMS = 3;

/** A figure's height and middle above the baseline, per font pixel */
const FIGURE_HEIGHT = 0.65;
const FIGURE_MIDDLE = 0.32;

/** For each character of the field: its place in the sequence of π, or -1. */
export function fieldDigitIndices(text: string): number[] {
  let next = 0;
  return Array.from(text, (char) => (char >= "0" && char <= "9" ? next++ : -1));
}

export interface BloomPlan {
  /** Waypoint in the expanded cloud, xyz per rose digit */
  cloud: Float32Array;
  /** leaves (or is born), expansion time, sets out for the rose, travel time */
  timing: Float32Array;
  /** Tumbling axis xyz and angle in radians */
  spin: Float32Array;
  /** Final orientation, as a quaternion */
  orientation: Float32Array;
}

export function createBloomPlan(rose: RoseGeometry, sourceCount: number): BloomPlan {
  const { count } = rose;
  if (sourceCount > count) throw new RangeError("the field holds more digits than the rose");

  const random = createRandom(31415);
  const plan: BloomPlan = {
    cloud: new Float32Array(count * 3),
    timing: new Float32Array(count * 4),
    spin: new Float32Array(count * 4),
    orientation: new Float32Array(count * 4),
  };
  const right = new Vector3();
  const up = new Vector3();
  const facing = new Vector3();
  const basis = new Matrix4();
  const quaternion = new Quaternion();

  for (let i = 0; i < count; i++) {
    const [x, y, z] = rose.positions.subarray(i * 3, i * 3 + 3);
    const tone = rose.tones[i];
    const source = i < sourceCount;

    // The cloud is a spiral disc of three arms. Each digit waits on the arm
    // nearest a point turned back from its destination, so paths curve inwards.
    const radius = 1.1 + tone * 2.3 + Math.sqrt(random()) * 1.1;
    const wanted = Math.atan2(z, x) - 1.5;
    const arm = radius * 1.15;
    const step = (Math.PI * 2) / CLOUD_ARMS;
    const nearest = arm + Math.round((wanted - arm) / step) * step;
    const angle = nearest + (random() - 0.5) * 0.5;
    // Thickest at the middle, for layers of depth.
    const height = y + (random() - 0.5) * 2.8 * Math.max(1 - radius / 5.5, 0.25);
    plan.cloud.set([Math.cos(angle) * radius, height, Math.sin(angle) * radius], i * 3);

    // Field digits lift off together; new ones stream out in the order of π.
    const later = source ? 0 : (i - sourceCount) / Math.max(count - sourceCount, 1);
    const leaves = source ? 0.2 + random() * 0.4 : 0.7 + 2.3 * later ** 0.8 + random() * 0.1;
    const expands = source ? 1.6 : 1.4;
    // The bud is whole early; then petal after petal closes around it, each
    // filling from base to tip.
    const arrives = 3.3 + 3.9 * tone ** 0.85 + rose.heights[i] * 0.25 + (random() - 0.5) * 0.2;
    const travels = 1.9 + random() * 0.2;
    plan.timing.set([leaves, expands, arrives - travels, travels], i * 4);

    const axis = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    plan.spin.set([axis.x, axis.y, axis.z, (random() < 0.5 ? -1 : 1) * (1.5 + random() * 3)], i * 4);

    right.fromArray(rose.right, i * 3);
    up.fromArray(rose.up, i * 3);
    facing.crossVectors(right, up);
    quaternion.setFromRotationMatrix(basis.makeBasis(right, up, facing));
    quaternion.toArray(plan.orientation, i * 4);
  }
  return plan;
}

export interface BloomSources {
  /** Start position xyz and figure height, in the field's own pixels */
  source: Float32Array;
  /** brightness, floating phase, 1 if the digit is visible in the field */
  extra: Float32Array;
}

/**
 * Where every rose digit starts. Field digits start exactly where they are
 * drawn; the rest wait at the end of the sequence.
 */
export function createBloomSources(
  text: string,
  slots: readonly FieldSlot[],
  headLength: number,
  count: number,
  into: BloomSources = { source: new Float32Array(count * 4), extra: new Float32Array(count * 3) },
): BloomSources {
  const indices = fieldDigitIndices(text);
  let last = 0;
  indices.forEach((k, i) => {
    if (k < 0 || k >= count) return;
    const slot = slots[i];
    into.source.set(
      [slot.x, slot.baseline + FIGURE_MIDDLE * slot.fontSize, slot.z, FIGURE_HEIGHT * slot.fontSize],
      k * 4,
    );
    // The same phase the field uses, so floating continues without a jump.
    const delay = i < headLength ? 0 : (i - headLength) / (text.length - headLength);
    into.extra.set([slot.alpha, delay * 97, 1], k * 3);
    last = k;
  });

  const tail = into.source.slice(last * 4, last * 4 + 4);
  const phase = into.extra[last * 3 + 1];
  for (let k = last + 1; k < count; k++) {
    into.source.set(tail, k * 4);
    into.extra.set([1, phase, 0], k * 3);
  }
  return into;
}
