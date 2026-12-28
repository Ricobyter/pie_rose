/** The phases of the experience and the moves between them. No React. */
import type { ExperiencePhase, SymbolOrigin } from "../types/experience";

export interface ExperienceState {
  phase: ExperiencePhase;
  /** null when there is no WebGL scene to animate in */
  origin: SymbolOrigin | null;
  /** Counts replays, so the landing screen can start afresh */
  run: number;
}

export type ExperienceAction =
  | { type: "begin"; origin: SymbolOrigin | null }
  | { type: "complete" | "expand" | "bloom" | "bloomed" | "replay" | "reset" };

export const initialExperience: ExperienceState = { phase: "landing", origin: null, run: 0 };

/** Each step is valid from exactly one phase, so repeats are ignored. */
const STEPS = {
  complete: ["transforming", "number"],
  expand: ["number", "digits"],
  bloom: ["digits", "roseTransforming"],
  bloomed: ["roseTransforming", "rose"],
  replay: ["rose", "leaving"],
} as const;

export function experienceReducer(state: ExperienceState, action: ExperienceAction): ExperienceState {
  if (action.type === "begin") {
    return state.phase === "landing"
      ? { ...state, phase: "transforming", origin: action.origin }
      : state;
  }
  if (action.type === "reset") {
    return state.phase === "leaving" ? { ...initialExperience, run: state.run + 1 } : state;
  }
  const [from, to] = STEPS[action.type];
  return state.phase === from ? { ...state, phase: to } : state;
}

/** The quote belongs to the finished rose, and only to it. */
export function showsQuote(phase: ExperiencePhase): boolean {
  return phase === "rose";
}
