import { NextResponse } from "next/server";
import { handleStripeEvent, verifySignature } from "@/lib/billing";

export const dynamic = "force-dynamic";

// Stripe calls this URL. The signature check is what makes it safe: anything unsigned or stale is rejected.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured." }, { status: 501 });
  const payload = await req.text();
  if (payload.length > 1_000_000 || !verifySignature(payload, req.headers.get("stripe-signature"), secret))
    return NextResponse.json({ error: "Bad signature." }, { status: 400 });
  let ev;
  try { ev = JSON.parse(payload); } catch { return NextResponse.json({ error: "Bad payload." }, { status: 400 }); }
  if (!ev?.id || !ev?.type || !ev?.data?.object) return NextResponse.json({ error: "Bad event." }, { status: 400 });
  try {
    return NextResponse.json({ received: true, result: await handleStripeEvent(ev) });
  } catch {
    return NextResponse.json({ error: "Could not process event." }, { status: 500 }); // Stripe retries on 5xx
  }
}
