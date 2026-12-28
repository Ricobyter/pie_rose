"use client";

import { useState } from "react";
import { content } from "@/config/content";
import type { StoredQuote } from "@/server/quoteStore";
import { CopyButton } from "./CopyButton";

const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

interface QuoteListProps {
  quotes: StoredQuote[];
  link: (shareId: string) => string;
  onDelete: (shareId: string) => Promise<void>;
}

/** Earlier quotes, newest first: preview, date, copy and delete. */
export function QuoteList({ quotes, link, onDelete }: QuoteListProps) {
  const [confirming, setConfirming] = useState("");
  const [deleting, setDeleting] = useState("");

  if (!quotes.length) return <p className="studio-note">{content.studio.empty}</p>;

  return (
    <ul className="studio-list">
      {quotes.map(({ shareId, quote, createdAt }) => (
        <li key={shareId}>
          <p className="studio-preview">{quote}</p>
          <div className="studio-row">
            {/* The server's time zone may differ from the reader's. */}
            <time dateTime={createdAt} suppressHydrationWarning>
              {date.format(new Date(createdAt))}
            </time>
            {confirming === shareId ? (
              <>
                <span>{content.studio.confirmDelete}</span>
                <button
                  type="button"
                  className="studio-link"
                  disabled={deleting === shareId}
                  onClick={async () => {
                    setDeleting(shareId);
                    await onDelete(shareId);
                    setDeleting("");
                    setConfirming("");
                  }}
                >
                  {content.studio.delete}
                </button>
                <button type="button" className="studio-link" onClick={() => setConfirming("")}>
                  {content.studio.keep}
                </button>
              </>
            ) : (
              <>
                <CopyButton url={() => link(shareId)} className="studio-link" />
                <button type="button" className="studio-link" onClick={() => setConfirming(shareId)}>
                  {content.studio.delete}
                </button>
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
