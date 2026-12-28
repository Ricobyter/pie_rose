"use client";

import { useEffect, useState } from "react";
import { content } from "@/config/content";

/** Copies the public link of a quote and says whether it worked. */
export function CopyButton({ url, className }: { url: () => string; className: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state !== "copied") return;
    const timer = window.setTimeout(() => setState("idle"), 2400);
    return () => window.clearTimeout(timer);
  }, [state]);

  async function copy() {
    const link = url();
    try {
      await navigator.clipboard.writeText(link);
      setState("copied");
    } catch {
      // Clipboard access can be refused: show the link to copy by hand.
      setState("failed");
      window.prompt(content.studio.copyByHand, link);
    }
  }

  return (
    <button type="button" className={className} onClick={copy}>
      <span aria-live="polite">
        {state === "copied" ? content.studio.copied : content.studio.copy}
      </span>
    </button>
  );
}
