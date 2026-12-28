"use client";

import { useCallback, useRef, useState } from "react";
import { content } from "@/config/content";
import { useExperience } from "@/hooks/useExperience";
import { useSound } from "@/hooks/useSound";
import { captureSymbol } from "@/lib/captureSymbol";
import { PI_SHORT } from "@/lib/pi";
import { formatPi } from "@/lib/piDigits";
import { createTransitionValues } from "@/lib/transition";
import { useBloomTimeline } from "./animations/useBloomTimeline";
import { useDigitsTimeline } from "./animations/useDigitsTimeline";
import { useReplayTimeline } from "./animations/useReplayTimeline";
import { useTransformationTimeline } from "./animations/useTransformationTimeline";
import { Finale } from "./Finale";
import { LandingScreen } from "./LandingScreen";
import { RoseStill } from "./RoseStill";
import { SoundToggle } from "./SoundToggle";
import { Atmosphere } from "./scene/Atmosphere";

interface ExperienceProps {
  /** The words under the rose. A share link brings its own. */
  quote?: string;
}

/** Owns the current phase and composes the layers of the experience. */
export function Experience({ quote }: ExperienceProps) {
  const { phase, origin, run, begin, complete, expand, bloom, bloomed, replay, reset } =
    useExperience();
  const sound = useSound(phase);
  // Height of the caption block, which the finished rose is framed above.
  const [caption, setCaption] = useState(0);
  const root = useRef<HTMLElement>(null);
  const values = useRef(createTransitionValues());
  const [sceneReady, setSceneReady] = useState(false);
  const onSceneReady = useCallback(() => setSceneReady(true), []);

  useTransformationTimeline({ phase, scope: root, values, onComplete: complete });

  useDigitsTimeline({ phase, scope: root, values, onExpand: expand });

  useBloomTimeline({
    phase,
    webgl: origin !== null,
    scope: root,
    values,
    onBloom: bloom,
    onBloomed: bloomed,
  });

  useReplayTimeline({ phase, scope: root, values, onReset: reset });

  const flowering = phase === "roseTransforming" || phase === "rose" || phase === "leaving";

  return (
    <main ref={root} data-phase={phase} className="relative min-h-dvh overflow-hidden">
      <Atmosphere
        phase={phase}
        origin={origin}
        values={values}
        caption={caption}
        onReady={onSceneReady}
      />
      <LandingScreen
        key={run}
        phase={phase}
        returning={run > 0}
        quote={quote ?? content.quote}
        onBegin={(glyph, pivot) => {
          sound.unlock();
          begin(sceneReady ? captureSymbol(glyph, pivot) : null);
        }}
      />
      {phase !== "landing" && !origin && (
        <div aria-hidden="true" data-morph="fallback" className="number-fallback">
          {PI_SHORT}
        </div>
      )}
      {(phase === "digits" || phase === "roseTransforming") && !origin && (
        <p data-morph="fallback-digits" className="digits-fallback">
          {formatPi(300)}
        </p>
      )}
      {flowering && !origin && (
        <div data-morph="scene">
          <RoseStill caption={caption} />
        </div>
      )}
      <Finale phase={phase} quote={quote} onReplay={replay} onResize={setCaption} />
      <SoundToggle audible={sound.audible} onToggle={sound.toggle} />
    </main>
  );
}
