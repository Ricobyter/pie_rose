"use client";

import { content } from "@/config/content";

interface SoundToggleProps {
  audible: boolean;
  onToggle: () => void;
}

/** A small speaker in the corner. */
export function SoundToggle({ audible, onToggle }: SoundToggleProps) {
  return (
    <button
      type="button"
      className="sound-toggle"
      onClick={onToggle}
      aria-label={audible ? content.soundOff : content.soundOn}
      title={audible ? content.soundOff : content.soundOn}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
        {audible ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
      </svg>
    </button>
  );
}
