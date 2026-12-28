import { createRandom } from "./random";

export interface MorphSeeds {
  /** Drift away from the symbol: xyz offsets in units of the spread radius */
  drift: Float32Array;
  /** Stagger, size and tint: one random triplet per particle */
  seeds: Float32Array;
}

export function createMorphSeeds(count: number, seed = 141592): MorphSeeds {
  const random = createRandom(seed);
  const drift = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 0.15 + random() * 0.85;
    drift[i * 3] = Math.cos(angle) * radius;
    drift[i * 3 + 1] = Math.sin(angle) * radius;
    drift[i * 3 + 2] = random() * 2 - 1;
    seeds[i * 3] = random();
    seeds[i * 3 + 1] = random();
    seeds[i * 3 + 2] = random();
  }

  return { drift, seeds };
}
