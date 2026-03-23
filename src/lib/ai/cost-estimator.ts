const TOKENS_PER_CHARACTER = 0.25;

const MODEL_PRICING = {
  "gpt-5.4-nano": {
    inputPerMillionUsd: 0.1,
    outputPerMillionUsd: 0.4,
  },
  "gpt-5.4-mini": {
    inputPerMillionUsd: 0.3,
    outputPerMillionUsd: 1.2,
  },
} as const;

export type SupportedModel = keyof typeof MODEL_PRICING;

type UsageNumbers = {
  inputTokens: number;
  outputTokens: number;
};

export function estimateTokensFromText(text: string) {
  if (!text.trim()) {
    return 0;
  }

  return Math.max(1, Math.ceil(text.length * TOKENS_PER_CHARACTER));
}

export function estimateCostUsd(model: SupportedModel, usage: UsageNumbers) {
  const pricing = MODEL_PRICING[model];
  const inputCost = (usage.inputTokens / 1_000_000) * pricing.inputPerMillionUsd;
  const outputCost = (usage.outputTokens / 1_000_000) * pricing.outputPerMillionUsd;

  return Number((inputCost + outputCost).toFixed(6));
}

export function estimateRequestCostUsd(params: {
  model: SupportedModel;
  systemPrompt: string;
  userPrompt: string;
  expectedOutputTokens: number;
}) {
  const inputTokens =
    estimateTokensFromText(params.systemPrompt) + estimateTokensFromText(params.userPrompt);
  const outputTokens = params.expectedOutputTokens;

  return {
    inputTokens,
    outputTokens,
    estimatedCostUsd: estimateCostUsd(params.model, {
      inputTokens,
      outputTokens,
    }),
  };
}

export function calculateActualCostUsd(params: {
  model: SupportedModel;
  inputTokens: number;
  outputTokens: number;
}) {
  return estimateCostUsd(params.model, {
    inputTokens: params.inputTokens,
    outputTokens: params.outputTokens,
  });
}
