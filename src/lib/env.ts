const OPENAI_PLACEHOLDERS = new Set([
  "",
  "REEMPLAZAR_CON_API_KEY_REAL",
  "your_api_key_here",
]);

export function getOpenAIApiKey() {
  const rawValue = process.env.OPENAI_API_KEY?.trim() ?? "";

  if (OPENAI_PLACEHOLDERS.has(rawValue)) {
    return null;
  }

  return rawValue;
}

export function getMonthlyBudgetUsd() {
  const rawValue = process.env.LLM_MONTHLY_BUDGET_USD?.trim() ?? "5";
  const parsedValue = Number(rawValue);

  if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
    return 5;
  }

  return parsedValue;
}

export function getDatabaseUrl() {
  return process.env.DATABASE_URL?.trim() || 'file:./dev.db';
}
