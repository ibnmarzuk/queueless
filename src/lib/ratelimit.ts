import { headers } from "next/headers";

// Best-effort abuse brake for public actions. In-memory per server instance, so on serverless it
// slows scripted spam but is not a hard global limit. Real accounts are protected separately by lockout.
const hits = new Map<string, number[]>();

export async function clientKey(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

/** True when this caller has used up `max` attempts within `windowMs`. Counts the attempt otherwise. */
export async function tooMany(scope: string, max: number, windowMs: number): Promise<boolean> {
  const key = `${scope}:${await clientKey()}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return false;
}

export const SLOW_DOWN = "Too many attempts. Please wait a few minutes and try again.";
