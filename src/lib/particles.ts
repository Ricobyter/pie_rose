import { createRandom } from "./random";

export interface ParticleField {
  /** xyz triplets */
  positions: Float32Array;
  /** Point size multiplier, one per particle */
  scales: Float32Array;
  /** Phase offset in radians, so particles drift and twinkle independently */
  phases: Float32Array;
  /** 0 = highlight colour, 1 = particle colour */
  tints: Float32Array;
}

export function createParticleField(
  count: number,
  [width, height, depth]: readonly [number, number, number],
  seed = 314159,
): ParticleField {
  const random = createRandom(seed);
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);
  const tints = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (random() - 0.5) * width;
    positions[i * 3 + 1] = (random() - 0.5) * height;
    positions[i * 3 + 2] = (random() - 0.5) * depth;
    // Cubed: mostly fine dust with a few brighter motes.
    scales[i] = 0.35 + random() ** 3 * 1.65;
    phases[i] = random() * Math.PI * 2;
    tints[i] = random() < 0.4 ? 1 : 0;
  }

  return { positions, scales, phases, tints };
}
