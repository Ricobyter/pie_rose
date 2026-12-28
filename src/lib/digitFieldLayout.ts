import { createRandom } from "./random";

/** Characters after "3." in the expanded field. */
export const FIELD_DECIMALS = { desktop: 500, compact: 320 };

/** Row height relative to column width */
const LINE_RATIO = 1.5;
/** The first characters, "3.14", are set larger. */
const HEAD_LENGTH = 4;
/** Camera distance in px per px of viewport height (50° vertical field of view). */
const CAMERA_DISTANCE = 1.072;

export interface FieldSlot {
  /** Centre of the character's advance box, CSS px from the screen centre */
  x: number;
  baseline: number;
  /** Depth in px; positive is towards the viewer */
  z: number;
  fontSize: number;
  /** 1 near the start, fading in the last rows so the sequence seems to go on */
  alpha: number;
}

/** Small screens, in either orientation, get the shorter sequence. */
export function fieldDecimals(width: number, height: number): number {
  return Math.min(width, height) <= 500 ? FIELD_DECIMALS.compact : FIELD_DECIMALS.desktop;
}

/**
 * Lays characters out in reading order on a gently curved sheet, with a small
 * random depth per character.
 */
export function layoutDigitField(
  count: number,
  width: number,
  height: number,
): FieldSlot[] {
  const areaWidth = width * 0.86;
  const areaHeight = height * 0.8;
  const columns = Math.max(
    1,
    Math.round(Math.sqrt((count * areaWidth * LINE_RATIO) / areaHeight)),
  );
  const rows = Math.ceil(count / columns);
  const cellWidth = areaWidth / columns;
  const cellHeight = Math.min(areaHeight / rows, cellWidth * 2);
  const fontSize = Math.min(cellWidth * 1.45, cellHeight * 0.76);
  const depth = Math.min(width, height) * 0.08;
  const camera = height * CAMERA_DISTANCE;
  const random = createRandom(2718);

  return Array.from({ length: count }, (_, i) => {
    const column = i % columns;
    const row = Math.floor(i / columns);
    const x = (column + 0.5) * cellWidth - areaWidth / 2;
    const y = (rows / 2 - row - 0.5) * cellHeight;
    const across = (2 * x) / areaWidth;
    const tail = Math.max((row / Math.max(rows - 1, 1) - 0.6) / 0.4, 0);

    const head = i < HEAD_LENGTH;
    const z = (random() - 0.5) * 2 * depth - across * across * depth * 1.5;
    // Undo perspective for position, so depth changes size without collisions.
    const unproject = (camera - z) / camera;
    // Draw the decimal point in towards the 3.
    const nudge = i === 1 ? cellWidth * 0.25 : 0;

    return {
      x: (x - nudge) * unproject,
      baseline: (y - fontSize * 0.32) * unproject,
      z,
      fontSize: fontSize * (head ? 1.35 : 1),
      alpha: head ? 1 : 0.9 * (1 - tail * 0.75),
    };
  });
}
