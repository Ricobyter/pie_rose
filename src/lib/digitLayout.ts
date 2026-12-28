import type { GlyphPlacement } from "@/types/experience";

/**
 * Centres a short string as one large line. Longer sequences will need their
 * own layout (rows, spiral, petals) returning the same GlyphPlacement shape.
 */
export function layoutLine(
  text: string,
  fontFamily: string,
  width: number,
  height: number,
): GlyphPlacement[] {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return [];

  const reference = 100;
  context.font = `${reference}px ${fontFamily}`;
  const advances = Array.from(text, (char) => context.measureText(char).width);
  const total = advances.reduce((sum, advance) => sum + advance, 0);
  const ascent = context.measureText(text).actualBoundingBoxAscent;

  const fontSize = Math.min((width * 0.82 * reference) / total, height * 0.5, 480);
  const scale = fontSize / reference;
  let x = (-total * scale) / 2;

  return Array.from(text, (char, i) => {
    const placement = { char, fontSize, x, baseline: (-ascent * scale) / 2 };
    x += advances[i] * scale;
    return placement;
  });
}
