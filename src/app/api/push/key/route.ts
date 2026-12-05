import { NextResponse } from "next/server";
import { pushPublicKey } from "@/lib/push";

export const dynamic = "force-dynamic";

// The public VAPID key is meant to be public. 404 when push is not configured, so the page hides the button.
export async function GET() {
  const key = pushPublicKey();
  return key ? NextResponse.json({ key }) : NextResponse.json({ key: null }, { status: 404 });
}
