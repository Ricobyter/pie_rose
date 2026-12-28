import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Experience } from "@/components/Experience";
import { isShareId } from "@/lib/quote";
import { getDatabase } from "@/server/database";
import { findQuote } from "@/server/quoteStore";

export const metadata: Metadata = {
  // The address is the only key to the quote: keep it out of search and referrers.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function SharedBloom({ params }: { params: Promise<{ shareId: string }> }) {
  // Looked up on every visit, so a deleted link stops working at once.
  await connection();
  const { shareId } = await params;
  const quote = isShareId(shareId) ? await findQuote(await getDatabase(), shareId) : null;
  if (quote === null) notFound();
  return <Experience quote={quote} />;
}
