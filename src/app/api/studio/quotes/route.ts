import { checkQuote } from "@/lib/quote";
import { getDatabase } from "@/server/database";
import { createQuote, listQuotes } from "@/server/quoteStore";
import { fail, readBody, reply, withSession } from "@/server/studio";

export async function GET(request: Request) {
  return withSession(request, async () => {
    const offset = Number(new URL(request.url).searchParams.get("offset") ?? 0);
    if (!Number.isSafeInteger(offset) || offset < 0) return fail(400, "Bad offset.");
    return reply(await listQuotes(await getDatabase(), offset));
  });
}

export async function POST(request: Request) {
  return withSession(request, async () => {
    const check = checkQuote((await readBody(request))?.quote);
    if (!check.ok) return fail(400, check.error);
    return reply(await createQuote(await getDatabase(), check.quote), 201);
  });
}
