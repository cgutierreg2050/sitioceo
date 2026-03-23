import { NextResponse } from "next/server";

import { getUsageSummary } from "@/features/usage/usage.service";

export async function GET() {
  try {
    const usage = await getUsageSummary();
    return NextResponse.json({ data: usage });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
