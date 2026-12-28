/**
 * Stages of the experience. Later phases extend this union
 * (digit expansion, rose) and the compiler points at every place to update.
 */
export type ExperiencePhase =
  | "landing"
  | "transforming"
  | "number"
  | "digits"
  | "roseTransforming"
  | "rose"
  | "leaving";

/**
 * Animated values shared between the GSAP timeline (writer) and the WebGL
 * frame loop (reader). Mutated in place, so no React render per frame.
 */
export interface TransitionValues {
  /** Opacity of the morph particles */
  particles: number;
  /** 0 → 1: the symbol breaks apart */
  disperse: number;
  /** 0 → 1: particles gather into the digits */
  converge: number;
  /** 0 → 1: solid digits appear */
  reveal: number;
  /** 0 → 1: idle floating fades in */
  settle: number;
  /** 0 → 1: 3.14 unfolds into the digit field */
  unfold: number;
  /** Opacity of the flat digit field */
  fade: number;
  /** Seconds into the transformation of the field into the rose */
  bloom: number;
  /** 0 → 1: the camera draws back for the cloud of digits */
  pull: number;
  /** 0 → 1: the camera comes round to the rose's hero view */
  orbit: number;
  /** Opacity of the solid digits; only the reduced-motion fade changes it */
  emerge: number;
  /** 0 → 1: the camera eases in while π transforms */
  push: number;
}

/**
 * Where the π glyph sits on screen. CSS pixels, origin at the viewport centre,
 * y pointing up.
 */
export interface SymbolOrigin {
  fontFamily: string;
  fontSize: number;
  x: number;
  baseline: number;
}

/** One character of a laid-out sequence, in the same coordinate system. */
export interface GlyphPlacement {
  char: string;
  fontSize: number;
  x: number;
  baseline: number;
}
