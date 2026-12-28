import type { SymbolOrigin } from "@/types/experience";
import { SYMBOL_SCALE } from "./transition";

/**
 * Measures the on-screen π so particles can start exactly on top of it, at the
 * size it will have once the first stage has scaled it up.
 */
export function captureSymbol(glyph: HTMLElement, pivot: HTMLElement): SymbolOrigin | null {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return null;

  const style = getComputedStyle(glyph);
  const box = glyph.getBoundingClientRect();
  // Includes any hover scale currently applied.
  const current = box.width / glyph.offsetWidth;
  const fontSize = parseFloat(style.fontSize) * current;

  context.font = `${fontSize}px ${style.fontFamily}`;
  const metrics = context.measureText(glyph.textContent ?? "");
  // CSS centres the font's content area within the line box.
  const baseline =
    box.top +
    box.height / 2 +
    (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;

  const pivotBox = pivot.getBoundingClientRect();
  const pivotX = pivotBox.left + pivotBox.width / 2;
  const pivotY = pivotBox.top + pivotBox.height / 2;
  const { clientWidth, clientHeight } = document.documentElement;

  return {
    fontFamily: style.fontFamily,
    fontSize: fontSize * SYMBOL_SCALE,
    x: pivotX + (box.left - pivotX) * SYMBOL_SCALE - clientWidth / 2,
    baseline: clientHeight / 2 - (pivotY + (baseline - pivotY) * SYMBOL_SCALE),
  };
}
