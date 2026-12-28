import type { Metadata } from "next";
import { connection } from "next/server";
import { PinGate } from "@/components/studio/PinGate";
import { Studio } from "@/components/studio/Studio";
import { StudioFrame } from "@/components/studio/StudioFrame";
import { content } from "@/config/content";
import { getDatabase, hasDatabase } from "@/server/database";
import { listQuotes } from "@/server/quoteStore";
import { hasSession, studioSecrets } from "@/server/studio";

export const metadata: Metadata = {
  title: "Studio — PI: Infinite Bloom",
  robots: { index: false, follow: false },
};

function Notice({ children }: { children: string }) {
  return (
    <StudioFrame>
      <p role="alert" className="studio-note">
        {children}
      </p>
    </StudioFrame>
  );
}

export default async function StudioPage() {
  // Settings and the session are read per request, never baked in at build time.
  await connection();
  if (!studioSecrets() || !hasDatabase()) return <Notice>{content.studio.unconfigured}</Notice>;
  if (!(await hasSession())) return <PinGate />;

  const page = await getDatabase()
    .then((db) => listQuotes(db))
    .catch((error: unknown) => {
      console.error("studio:", error);
      return null;
    });
  if (!page) return <Notice>{content.studio.unavailable}</Notice>;
  return <Studio initial={page} siteUrl={process.env.SITE_URL?.replace(/\/+$/, "") ?? ""} />;
}
