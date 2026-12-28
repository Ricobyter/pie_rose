import type { GlyphPlacement } from "@/types/experience";

/** Rasterisation scale for sampling: half resolution is plenty. */
const SAMPLE_SCALE = 0.5;

/**
 * Picks `count` random points inside the drawn glyphs.
 * Returns xy pairs in the placements' coordinate system.
 */
export function sampleGlyphs(
  glyphs: readonly GlyphPlacement[],
  fontFamily: string,
  width: number,
  height: number,
  count: number,
  random: () => number,
): Float32Array {
  const points = new Float32Array(count * 2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * SAMPLE_SCALE);
  canvas.height = Math.ceil(height * SAMPLE_SCALE);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return points;

  context.scale(SAMPLE_SCALE, SAMPLE_SCALE);
  for (const glyph of glyphs) {
    context.font = `${glyph.fontSize}px ${fontFamily}`;
    context.fillText(glyph.char, width / 2 + glyph.x, height / 2 - glyph.baseline);
  }

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const filled: number[] = [];
  for (let i = 0; i < canvas.width * canvas.height; i++) {
    if (data[i * 4 + 3] > 128) filled.push(i);
  }
  if (filled.length === 0) return points;

  for (let i = 0; i < count; i++) {
    const pixel = filled[Math.floor(random() * filled.length)];
    const px = ((pixel % canvas.width) + random()) / SAMPLE_SCALE;
    const py = (Math.floor(pixel / canvas.width) + random()) / SAMPLE_SCALE;
    points[i * 2] = px - width / 2;
    points[i * 2 + 1] = height / 2 - py;
  }

  return points;
}
