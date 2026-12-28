/**
 * How long each part of the experience lasts, in seconds. The timelines read
 * these, so the whole journey can be retimed (and checked) in one place.
 */
export const TIMING = {
  /** π dissolves and gathers into 3.14 (see useTransformationTimeline) */
  transform: 4.4,
  /** 3.14 rests, long enough to be read */
  numberHold: 0.7,
  /** 3.14 streams out into the digit field */
  unfold: 3,
  /** A breath on the finished field before it lifts apart */
  digitsHold: 0.3,
  /** The field assembles into the rose and the camera settles */
  bloom: 8,
  /** Stillness before the quote, then its fade */
  quoteDelay: 0.3,
  quoteFade: 2.2,
  /** The replay control follows the quote */
  replayDelay: 2,
  /** The finished scene fades away before starting again */
  leave: 1,
} as const;

/** From the click on π to the finished rose */
export const JOURNEY_SECONDS =
  TIMING.transform + TIMING.numberHold + TIMING.unfold + TIMING.digitsHold + TIMING.bloom;
