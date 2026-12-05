import { NextResponse } from "next/server";
import { getCustomerId } from "@/lib/session";

export const dynamic = "force-dynamic";

const bad = (status: number, error: string) => NextResponse.json({ error }, { status });

// Subscriptions belong to the anonymous customer cookie, so alerts only ever reach the device that joined.
export async function POST(req: Request) {
  const cid = await getCustomerId();
  if (!cid) return bad(401, "Join a queue first.");
  if (!process.env.DATABASE_URL) return bad(501, "Alerts need the database.");
  const b = await req.json().catch(() => null) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
  if (!b?.endpoint?.startsWith("https://") || b.endpoint.length > 1000 || !b.keys?.p256dh || !b.keys?.auth) return bad(400, "Invalid subscription.");
  await (await import("@/lib/pg-store")).savePushSubscription(cid, { endpoint: b.endpoint, p256dh: b.keys.p256dh, auth: b.keys.auth });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const cid = await getCustomerId();
  if (!cid || !process.env.DATABASE_URL) return NextResponse.json({ ok: true });
  const b = await req.json().catch(() => null) as { endpoint?: string } | null;
  if (b?.endpoint) await (await import("@/lib/pg-store")).removePushSubscription(cid, b.endpoint);
  return NextResponse.json({ ok: true });
}
