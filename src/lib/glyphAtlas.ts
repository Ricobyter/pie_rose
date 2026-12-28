import { theme } from "@/config/theme";

export const ATLAS_CHARS = "0123456789.";
export const ATLAS_COLUMNS = 4;
export const ATLAS_ROWS = 3;

/** Font size the atlas is drawn at; sharp up to the large 3.14. */
export const ATLAS_FONT_SIZE = 512;
export const CELL_WIDTH = 420;
export const CELL_HEIGHT = 540;
/** Baseline position, measured from the top of a cell */
export const CELL_BASELINE = 430;

export interface GlyphAtlas {
  canvas: HTMLCanvasElement;
  /** Advance width of each character at ATLAS_FONT_SIZE */
  advances: Record<string, number>;
}

const cache = new Map<string, GlyphAtlas>();

/**
 * All eleven characters in one image, with the theme gradient and a soft glow,
 * so any number of digits renders in a single draw call. Cached per font.
 */
export function getGlyphAtlas(fontFamily: string): GlyphAtlas {
  let atlas = cache.get(fontFamily);
  if (!atlas) cache.set(fontFamily, (atlas = drawGlyphAtlas(fontFamily)));
  return atlas;
}

function drawGlyphAtlas(fontFamily: string): GlyphAtlas {
  const canvas = document.createElement("canvas");
  canvas.width = CELL_WIDTH * ATLAS_COLUMNS;
  canvas.height = CELL_HEIGHT * ATLAS_ROWS;
  const context = canvas.getContext("2d")!;
  context.font = `${ATLAS_FONT_SIZE}px ${fontFamily}`;

  const [top, middle, base] = theme.gradients.digits;
  const strength = Math.min(0.7 * theme.effects.glowIntensity, 1);
  const advances: Record<string, number> = {};

  Array.from(ATLAS_CHARS).forEach((char, i) => {
    const advance = context.measureText(char).width;
    advances[char] = advance;

    const x = (i % ATLAS_COLUMNS) * CELL_WIDTH + (CELL_WIDTH - advance) / 2;
    const y = Math.floor(i / ATLAS_COLUMNS) * CELL_HEIGHT + CELL_BASELINE;

    // Gradient spans digit height, so the period takes the colour at its height.
    const gradient = context.createLinearGradient(0, y - ATLAS_FONT_SIZE * 0.66, 0, y);
    gradient.addColorStop(0, top);
    gradient.addColorStop(0.32, middle);
    gradient.addColorStop(0.85, base);
    context.fillStyle = gradient;

    // Two soft glow passes, then the crisp glyph on top.
    context.shadowColor = theme.colors.glow;
    context.globalAlpha = strength;
    for (const blur of [56, 18]) {
      context.shadowBlur = blur;
      context.fillText(char, x, y);
    }
    context.shadowBlur = 0;
    context.globalAlpha = 1;
    context.fillText(char, x, y);
  });

  return { canvas, advances };
}
