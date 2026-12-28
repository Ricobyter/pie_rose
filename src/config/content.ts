/**
 * The words of the experience. Edit them here; no component needs to change.
 */
export const content = {
  /** Shown once the rose is complete */
  quote: "Even infinity finds its way to bloom.",
  /** Optional lines under the quote; leave empty to show nothing */
  attribution: "",
  supportingText: "",

  /**
   * Background music, served from `public/`. Add a file you are licensed to use;
   * without one the synthesised ambience plays. Leave empty to turn this off.
   */
  music: "/audio/river_flows_in_you.mp3",

  replay: "Replay",
  soundOn: "Turn sound on",
  soundOff: "Turn sound off",

  /** Shown with the still rose when the browser has no WebGL */
  fallbackNote: "A still view. The moving experience needs WebGL.",
  fallbackAlt: "A red rose whose petals are made of the digits of pi",

  /** The private page where share links are made */
  studio: {
    title: "Quote Studio",
    pinLabel: "Six digit PIN",
    enter: "Enter",
    entering: "Checking…",
    quoteLabel: "Quote",
    generate: "Generate share link",
    generating: "Generating…",
    ready: "Your link is ready.",
    linkLabel: "Share link",
    copy: "Copy link",
    copied: "Copied",
    copyByHand: "Copy this link:",
    delete: "Delete",
    confirmDelete: "Delete this link?",
    keep: "Keep",
    older: "Show older",
    lock: "Lock studio",
    empty: "Nothing here yet. Your first quote will appear below the editor.",
    unconfigured: "The studio is not configured yet. See the README for its settings.",
    unavailable: "The quote library is unavailable. Please try again.",
  },

  /** What a visitor to a share link sees if the rose cannot be shown */
  share: {
    missing: "This bloom is no longer here.",
    original: "See the original",
    unavailable: "This bloom could not be opened just now.",
    retry: "Try again",
  },
} as const;
