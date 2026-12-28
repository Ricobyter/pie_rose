"use client";

import { content } from "@/config/content";

/** The library could not be reached: say so plainly and offer another try. */
export default function Unavailable({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="share-message">
      <p aria-hidden="true" className="studio-mark">
        π
      </p>
      <h1>{content.share.unavailable}</h1>
      <button type="button" className="studio-link" onClick={() => retry()}>
        {content.share.retry}
      </button>
    </main>
  );
}
