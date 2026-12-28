import type { TransitionValues } from "@/types/experience";

/** How much π grows before it dissolves. */
export const SYMBOL_SCALE = 1.08;

export function createTransitionValues(): TransitionValues {
  return { particles: 0, disperse: 0, converge: 0, reveal: 0, settle: 0, unfold: 0, fade: 1,
    bloom: 0, pull: 0, orbit: 0, emerge: 1, push: 0 };
}
