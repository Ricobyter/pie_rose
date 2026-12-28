/**
 * Every colour in the experience. Change a hex value here and the CSS, the
 * WebGL particles, the digit textures and the favicon all follow.
 *
 * Use 6-digit hex values.
 */
export const theme = {
  colors: {
    /** Page background and browser chrome */
    background: "#050305",
    /** Outer ring of the atmospheric glow behind the centre */
    surface: "#160307",
    /** Core of the atmospheric glow */
    secondary: "#4A0715",
    /** Dominant brand red: halo behind π, deepest morph particles */
    primary: "#9E1835",
    /** "Click to begin", focus ring, favicon */
    accent: "#E65B72",
    /** Brightest tone: hovered hint, a few sparkling particles */
    highlight: "#FFB2BE",
    /** Main colour of the morph particles and background dust */
    particle: "#E65B72",
    /** Soft light around π and the digits */
    glow: "#9E1835",
    /** Body text */
    text: "#FFB2BE",
    /** Darkening at the screen edges */
    vignette: "#000000",
  },

  /** Top-to-bottom gradients: highlight, middle, base */
  gradients: {
    /** The giant π */
    pi: ["#FFB2BE", "#E65B72", "#9E1835"],
    /** 3.14 and the digit field */
    digits: ["#FFB2BE", "#E65B72", "#9E1835"],
    /** The rose's digits: heart, middle petals, outer petals, rims and highlights */
    rose: ["#8E1131", "#C22A4A", "#E65B72", "#FFB2BE"],
  },

  /** Multipliers. 1 is the designed look. */
  effects: {
    /** Strength of the glow around π, 3.14 and the digits */
    glowIntensity: 1,
    /** Opacity of all particles */
    particleOpacity: 1,
  },
} as const;

/** The theme as CSS custom properties, applied to <html> in app/layout.tsx. */
export const themeCssVariables: Record<`--theme-${string}`, string> = {
  ...Object.fromEntries(
    Object.entries(theme.colors).map(([name, value]) => [`--theme-${name}`, value]),
  ),
  ...Object.fromEntries(
    Object.entries(theme.gradients).flatMap(([name, stops]) =>
      stops.map((value, i) => [`--theme-${name}-${i + 1}`, value]),
    ),
  ),
  "--theme-glow-intensity": String(theme.effects.glowIntensity),
};
