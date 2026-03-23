import { NextRequest, NextResponse } from "next/server";
import type { GenerationType } from "@prisma/client";

import { createGeneration, listGenerations } from "@/features/generations/generation.service";
import { parseCreateGenerationInput } from "@/features/generations/generation.schemas";

const generationTypes = new Set([
  "content_idea",
  "linkedin_personal",
  "linkedin_company",
  "seo_post",
  "seo_article",
  "landing_copy",
]);

export async function GET(request: NextRequest) {
  try {
    const brandId = request.nextUrl.searchParams.get("brandId") ?? undefined;
    const typeParam = request.nextUrl.searchParams.get("type") ?? undefined;
    const type = typeParam && generationTypes.has(typeParam) ? (typeParam as GenerationType) : undefined;

    const generations = await listGenerations({ brandId, type });
    return NextResponse.json({ data: generations });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = parseCreateGenerationInput(body);
    const result = await createGeneration(input);

    if (result.blocked) {
      return NextResponse.json(result, { status: 429 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error.";
    const status = message.includes("required") || message.includes("invalid") ? 400 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
