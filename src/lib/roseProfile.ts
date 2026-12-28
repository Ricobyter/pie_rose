/** How much rose a device is asked to draw. Pure, so it can be tested. */

export interface DeviceTraits {
  width: number;
  height: number;
  /** navigator.hardwareConcurrency */
  cores?: number;
  /** navigator.deviceMemory in GB (Chromium only) */
  memory?: number;
  /** The main pointer is a finger */
  touch?: boolean;
}

export interface RoseProfile {
  count: number;
  /** Upper bound on the canvas pixel ratio */
  maxDpr: number;
}

export function pickRoseProfile({ width, height, cores = 8, memory = 8, touch = false }: DeviceTraits): RoseProfile {
  const short = Math.min(width, height);
  const phone = short <= 500;
  // Privacy settings can under-report cores and memory; the result is only a
  // somewhat lighter rose, so that is acceptable.
  const modest = cores <= 4 || memory <= 4;

  if (phone) return modest ? { count: 2200, maxDpr: 1.25 } : { count: 2800, maxDpr: 1.5 };
  if (modest) return { count: 3000, maxDpr: 1.25 };
  if (touch) return { count: 3600, maxDpr: 1.5 };
  return { count: 4200, maxDpr: 1.5 };
}

/** The profile for the device this is running on. Browser only. */
export function readRoseProfile(): RoseProfile {
  const { hardwareConcurrency, deviceMemory } = navigator as Navigator & { deviceMemory?: number };
  return pickRoseProfile({
    width: window.innerWidth,
    height: window.innerHeight,
    cores: hardwareConcurrency,
    memory: deviceMemory,
    touch: window.matchMedia("(pointer: coarse)").matches,
  });
}
