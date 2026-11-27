import { NextResponse } from "next/server";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
export function requestOrigin(request: Request) {
  // Next's internal URL can use localhost even when the actual Host is 127.0.0.1.
  // Host is supplied by HTTP routing; browsers cannot override it in fetch().
  const url = new URL(request.url);
  url.host = request.headers.get("host") || url.host;
  return url.origin;
}
export function sameOrigin(request: Request) {
  return request.headers.get("origin") === requestOrigin(request);
}
// Supplementary per-process abuse protection. Supabase Auth enforces its own
// distributed limits. Do not use this in-memory limiter as a global quota.
const buckets = new Map<string, { count: number; until: number }>();
export function allowRequest(key: string, limit = 15, now = Date.now()) {
  if (buckets.size > 1000) for (const [id, value] of buckets) if (value.until < now) buckets.delete(id);
  const entry = buckets.get(key);
  if (!entry || entry.until < now) { buckets.set(key, { count: 1, until: now + 60_000 }); return true; }
  entry.count += 1;
  return entry.count <= limit;
}
export async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("INVALID_BODY");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > 16_384) { await reader.cancel(); throw new Error("BODY_TOO_LARGE"); }
    chunks.push(part.value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder().decode(body)) as unknown;
}
