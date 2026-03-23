import { NextResponse } from "next/server";

import { getMonthlyBudgetUsd, getOpenAIApiKey } from "@/lib/env";

export async function GET() {
  const hasOpenAIKey = Boolean(getOpenAIApiKey());

  return NextResponse.json({
    hasOpenAIKey,
    mode: hasOpenAIKey ? "openai" : "mock",
    budgetUsd: getMonthlyBudgetUsd(),
  });
}
