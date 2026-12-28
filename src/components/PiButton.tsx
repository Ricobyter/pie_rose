import { useRef } from "react";

interface PiButtonProps {
  onActivate: (glyph: HTMLElement, pivot: HTMLElement) => void;
  disabled: boolean;
  describedBy: string;
}

/** The π symbol as a real button: keyboard, touch and screen-reader friendly. */
export function PiButton({ onActivate, disabled, describedBy }: PiButtonProps) {
  const glyph = useRef<HTMLSpanElement>(null);

  return (
    <button
      type="button"
      className="pi-button"
      onClick={(event) => {
        if (glyph.current) onActivate(glyph.current, event.currentTarget);
      }}
      disabled={disabled}
      aria-label="Pi. Begin the experience"
      aria-describedby={describedBy}
    >
      <span aria-hidden="true" data-morph="symbol" className="pi-stage">
        <span className="pi-halo" />
        <span ref={glyph} className="pi-glyph">
          π
        </span>
      </span>
    </button>
  );
}
