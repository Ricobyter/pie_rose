"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { content } from "@/config/content";
import { StudioFrame } from "./StudioFrame";
import { send } from "./send";

/** Asks for the PIN. It is only ever checked on the server. */
export function PinGate() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const result = await send("/api/studio/session", { method: "POST", body: { pin } });
    if (result.ok) return router.refresh();
    setPin("");
    setError(result.error);
    setBusy(false);
  }

  return (
    <StudioFrame>
      <form onSubmit={submit} className="studio-form">
        <label htmlFor="pin">{content.studio.pinLabel}</label>
        <input
          id="pin"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          autoFocus
          className="studio-pin"
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
          aria-describedby="pin-error"
        />
        <p id="pin-error" role="alert" className="studio-error">
          {error}
        </p>
        <button type="submit" className="studio-button" disabled={busy || pin.length !== 6}>
          {busy ? content.studio.entering : content.studio.enter}
        </button>
      </form>
    </StudioFrame>
  );
}
