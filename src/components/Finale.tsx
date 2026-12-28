"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { content } from "@/config/content";
import { showsQuote } from "@/lib/experienceMachine";
import { quoteScale } from "@/lib/quote";
import { TIMING } from "@/lib/timing";
import type { ExperiencePhase } from "@/types/experience";

gsap.registerPlugin(useGSAP);

interface FinaleProps {
  phase: ExperiencePhase;
  /** A shared quote; without one the configured words are shown */
  quote?: string;
  onReplay: () => void;
  /** Reports the height to keep clear of the rose, in CSS pixels */
  onResize: (height: number) => void;
}

/**
 * The quote and the replay control, along the bottom edge. Always laid out, but
 * hidden until the rose is complete, so the rose can be framed above it.
 */
export function Finale({ phase, quote, onReplay, onResize }: FinaleProps) {
  // A shared quote stands alone: the configured extra lines do not belong to it.
  const own = quote === undefined;
  const text = quote ?? content.quote;
  const root = useRef<HTMLDivElement>(null);
  const shown = showsQuote(phase);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const observer = new ResizeObserver(() => onResize(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, [onResize]);

  useGSAP(
    () => {
      const parts = gsap.utils.toArray<HTMLElement>("[data-finale]", root.current);
      if (phase === "leaving") {
        gsap.to(parts, { autoAlpha: 0, duration: TIMING.leave * 0.8, ease: "sine.inOut", overwrite: true });
        return;
      }
      if (!shown) {
        gsap.set(parts, { autoAlpha: 0, overwrite: true });
        return;
      }
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      parts.forEach((part) => {
        const control = part.dataset.finale === "control";
        gsap.fromTo(
          part,
          { autoAlpha: 0, y: still ? 0 : 14 },
          {
            autoAlpha: 1,
            y: 0,
            duration: control ? 1.2 : TIMING.quoteFade,
            delay: TIMING.quoteDelay + (control ? TIMING.replayDelay : 0),
            ease: "power2.out",
          },
        );
      });
    },
    { dependencies: [phase === "leaving", shown], scope: root },
  );

  return (
    <div ref={root} className="finale">
      <figure data-finale="quote" data-length={quoteScale(text)} className="finale-quote">
        <blockquote>
          <p>&ldquo;{text}&rdquo;</p>
        </blockquote>
        {own && content.attribution && <figcaption>{content.attribution}</figcaption>}
        {own && content.supportingText && <p className="finale-note">{content.supportingText}</p>}
      </figure>
      <button type="button" data-finale="control" className="finale-replay" onClick={onReplay}>
        {content.replay}
      </button>
    </div>
  );
}
