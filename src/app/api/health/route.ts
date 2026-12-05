import { NextResponse } from "next/server";
import { listOrganisations, storageMode } from "@/lib/store";

export const dynamic = "force-dynamic";

// Reports which backend is active and whether it answers. Never returns connection details.
export async function GET() {
  try {
    const orgs = await listOrganisations();
    const accounts = process.env.DATABASE_URL ? await (await import("@/lib/pg-auth")).adminStatus() : undefined;
    return NextResponse.json({ ok: true, storage: storageMode(), organisations: orgs.length, accounts });
  } catch {
    return NextResponse.json({ ok: false, storage: storageMode() }, { status: 503 });
  }
}
