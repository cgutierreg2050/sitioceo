import { NextResponse } from "next/server";

import { listBrands } from "@/features/brands/brand.service";

export async function GET() {
  try {
    const brands = await listBrands();
    return NextResponse.json({ data: brands });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
