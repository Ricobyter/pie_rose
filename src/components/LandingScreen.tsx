import { useEffect, useRef } from "react";
import { PI_SHORT } from "@/lib/pi";
import { formatPi } from "@/lib/piDigits";
import type { ExperiencePhase } from "@/types/experience";
import { Magnetic } from "./animations/Magnetic";
import { Reveal } from "./animations/Reveal";
import { PiButton } from "./PiButton";

const HINT_ID = "begin-hint";

interface LandingScreenProps {
  phase: ExperiencePhase;
  /** true after a replay: keyboard focus is put back on π */
  returning: boolean;
  /** Read out once the rose is complete */
  quote: string;
  onBegin: (glyph: HTMLElement, pivot: HTMLElement) => void;
}

export function LandingScreen({ phase, returning, quote, onBegin }: LandingScreenProps) {
  const idle = phase === "landing";
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    if (returning) section.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [returning]);

  return (
    <section ref={section} className="relative flex min-h-dvh flex-col items-center justify-center gap-[clamp(2rem,6vh,4rem)] px-6">
      <h1 className="sr-only">PI — Infinite Bloom</h1>
      <p className="sr-only" aria-live="polite">
        {phase === "number" && `Pi is approximately ${PI_SHORT}`}
        {phase === "digits" && `Pi continues: ${formatPi(30)} and on without end`}
        {phase === "roseTransforming" && "The digits of pi are gathering into a rose"}
        {phase === "rose" && `A rose made entirely of the digits of pi. ${quote}`}
      </p>
      <Reveal>
        <div data-reveal>
          <Magnetic frozen={!idle}>
            <PiButton onActivate={onBegin} disabled={!idle} describedBy={HINT_ID} />
          </Magnetic>
        </div>
        <p data-reveal id={HINT_ID} className="begin-hint" aria-hidden={!idle}>
          <span data-morph="hint" className="inline-block">
            Click to begin
          </span>
        </p>
      </Reveal>
    </section>
  );
}
