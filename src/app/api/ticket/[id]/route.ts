import { NextResponse } from "next/server";
import { ticketView } from "@/lib/demo-store";
import { getCustomerId } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const t = ticketView((await params).id, { customerId: await getCustomerId() });
  if (!t) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(t, { headers: { "Cache-Control": "no-store" } });
}
