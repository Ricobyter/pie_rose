/** Rules for quote text, shared by the studio form and the server. */

export const QUOTE_MAX_CHARS = 280;
export const QUOTE_MAX_LINES = 6;

/** Characters as a reader counts them, not UTF-16 units. */
export const quoteLength = (text: string) => Array.from(text).length;

// Control characters other than the newline, and the bidirectional overrides
// that can make text display in a different order from how it was written.
const UNSAFE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g;

// The experience adds its own quotation marks around the text.
const WRAPPED = /^["“]([^"“”]*)["”]$/;

export function normalizeQuote(input: string): string {
  const text = input
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, " ")
    .replace(UNSAFE, "")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return (WRAPPED.exec(text)?.[1] ?? text).trim();
}

export type QuoteCheck = { ok: true; quote: string } | { ok: false; error: string };

export function checkQuote(input: unknown): QuoteCheck {
  const quote = typeof input === "string" ? normalizeQuote(input) : "";
  // Invisible format characters alone are not a quote.
  if (!quote.replace(/[\s\p{Cf}]/gu, "")) return { ok: false, error: "Write a quote first." };
  if (quoteLength(quote) > QUOTE_MAX_CHARS) {
    return { ok: false, error: `Keep the quote to ${QUOTE_MAX_CHARS} characters or fewer.` };
  }
  if (quote.split("\n").length > QUOTE_MAX_LINES) {
    return { ok: false, error: `Keep the quote to ${QUOTE_MAX_LINES} lines or fewer.` };
  }
  return { ok: true, quote };
}

/** 16 random bytes in base64url */
export const isShareId = (value: string) => /^[A-Za-z0-9_-]{22}$/.test(value);

/** How much the finished quote has to shrink to stay clear of the rose. */
export function quoteScale(quote: string): "short" | "medium" | "long" {
  const length = quoteLength(quote);
  const lines = quote.split("\n").length;
  if (length > 160 || lines > 3) return "long";
  return length > 80 || lines > 2 ? "medium" : "short";
}
