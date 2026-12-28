import { content } from "@/config/content";

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

/** One studio request. Network and server failures come back as values. */
export async function send<T = unknown>(
  url: string,
  { method = "GET", body }: { method?: string; body?: unknown } = {},
): Promise<Result<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json();
    if (response.ok) return { ok: true, data: data as T };
    return { ok: false, status: response.status, error: data?.error ?? content.studio.unavailable };
  } catch {
    return { ok: false, status: 0, error: content.studio.unavailable };
  }
}
