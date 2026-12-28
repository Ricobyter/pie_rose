import { isShareId } from "@/lib/quote";
import { getDatabase } from "@/server/database";
import { deleteQuote } from "@/server/quoteStore";
import { fail, reply, withSession } from "@/server/studio";

export async function DELETE(request: Request, { params }: { params: Promise<{ shareId: string }> }) {
  return withSession(request, async () => {
    const { shareId } = await params;
    const removed = isShareId(shareId) && (await deleteQuote(await getDatabase(), shareId));
    return removed ? reply({ ok: true }) : fail(404, "That quote no longer exists.");
  });
}
