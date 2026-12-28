"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { content } from "@/config/content";
import { QUOTE_MAX_CHARS, checkQuote, normalizeQuote, quoteLength } from "@/lib/quote";
import type { StoredQuote } from "@/server/quoteStore";
import { CopyButton } from "./CopyButton";
import { QuoteList } from "./QuoteList";
import { StudioFrame } from "./StudioFrame";
import { send } from "./send";

interface StudioProps {
  initial: { quotes: StoredQuote[]; more: boolean };
  /** Base of the public links; empty uses the address the studio is open on */
  siteUrl: string;
}

export function Studio({ initial, siteUrl }: StudioProps) {
  const router = useRouter();
  const [quotes, setQuotes] = useState(initial.quotes);
  const [more, setMore] = useState(initial.more);
  const [draft, setDraft] = useState("");
  const [created, setCreated] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const link = (shareId: string) => `${siteUrl || window.location.origin}/p/${shareId}`;
  const length = quoteLength(normalizeQuote(draft));

  /** An expired session sends the studio back to the PIN screen. */
  function report(status: number, message: string) {
    if (status === 401) router.refresh();
    else setError(message);
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setCreated("");
    const check = checkQuote(draft);
    if (!check.ok) return setError(check.error);

    setBusy(true);
    const result = await send<StoredQuote>("/api/studio/quotes", {
      method: "POST",
      body: { quote: check.quote },
    });
    setBusy(false);
    if (!result.ok) return report(result.status, result.error);
    setQuotes((current) => [result.data, ...current]);
    setCreated(link(result.data.shareId));
    setDraft("");
  }

  async function remove(shareId: string) {
    setError("");
    const result = await send(`/api/studio/quotes/${shareId}`, { method: "DELETE" });
    // Already gone counts as deleted.
    if (!result.ok && result.status !== 404) return report(result.status, result.error);
    setQuotes((current) => current.filter((quote) => quote.shareId !== shareId));
    setCreated((current) => (current.endsWith(shareId) ? "" : current));
  }

  async function older() {
    const result = await send<StudioProps["initial"]>(`/api/studio/quotes?offset=${quotes.length}`);
    if (!result.ok) return report(result.status, result.error);
    setQuotes((current) => {
      const seen = new Set(current.map((quote) => quote.shareId));
      return [...current, ...result.data.quotes.filter((quote) => !seen.has(quote.shareId))];
    });
    setMore(result.data.more);
  }

  async function lock() {
    await send("/api/studio/session", { method: "DELETE" });
    router.refresh();
  }

  return (
    <StudioFrame>
      <form onSubmit={create} className="studio-form" noValidate>
        <label htmlFor="quote">{content.studio.quoteLabel}</label>
        <textarea
          id="quote"
          className="studio-editor"
          rows={4}
          required
          value={draft}
          placeholder={content.quote}
          onChange={(event) => {
            setDraft(event.target.value);
            setError("");
          }}
          aria-describedby="quote-count quote-error"
          aria-invalid={length > QUOTE_MAX_CHARS}
        />
        <p id="quote-count" className="studio-count" data-over={length > QUOTE_MAX_CHARS}>
          {length} / {QUOTE_MAX_CHARS}
        </p>
        <p id="quote-error" role="alert" className="studio-error">
          {error}
        </p>
        <button type="submit" className="studio-button" disabled={busy}>
          {busy ? content.studio.generating : content.studio.generate}
        </button>
      </form>

      {created && (
        <section className="studio-result" aria-label={content.studio.ready}>
          <p role="status">{content.studio.ready}</p>
          <input
            readOnly
            value={created}
            aria-label={content.studio.linkLabel}
            onFocus={(event) => event.target.select()}
          />
          <CopyButton url={() => created} className="studio-button" />
        </section>
      )}

      <QuoteList quotes={quotes} link={link} onDelete={remove} />
      {more && (
        <button type="button" className="studio-link" onClick={older}>
          {content.studio.older}
        </button>
      )}
      <button type="button" className="studio-link studio-lock" onClick={lock}>
        {content.studio.lock}
      </button>
    </StudioFrame>
  );
}
