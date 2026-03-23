import { BrandType, GenerationStatus } from "@prisma/client";
import type { GenerationType, TargetWebsite } from "@prisma/client";

import { calculateActualCostUsd, estimateRequestCostUsd, type SupportedModel } from "@/lib/ai/cost-estimator";
import { generateContent } from "@/lib/ai/openai";
import { ensureDatabase, prisma } from "@/lib/db/prisma";
import { getOpenAIApiKey } from "@/lib/env";
import { getBrandById } from "@/features/brands/brand.service";
import type { CreateGenerationInput } from "@/features/generations/generation.schemas";
import { buildPrompt } from "@/features/prompts/prompt.service";
import { getBudgetStatus } from "@/features/usage/budget.service";

function getModelForType(type: GenerationType): SupportedModel {
  return type === "content_idea" ? "gpt-5.4-nano" : "gpt-5.4-mini";
}

function getExpectedOutputTokens(type: GenerationType) {
  if (type === "content_idea") {
    return 500;
  }

  if (type === "seo_article") {
    return 1600;
  }

  if (type === "landing_copy") {
    return 1100;
  }

  return 900;
}

function assertBrandMatchesType(brandType: BrandType, generationType: GenerationType) {
  if (generationType === "linkedin_personal" && brandType !== BrandType.personal) {
    throw new Error("linkedin_personal requires a personal brand.");
  }

  if (generationType === "linkedin_company" && brandType !== BrandType.company) {
    throw new Error("linkedin_company requires a company brand.");
  }
}

function inferTargetWebsite(brandType: BrandType) {
  return brandType === BrandType.company ? "trilayer" : "kggdev";
}

function assertTargetWebsiteMatchesBrand(brandType: BrandType, targetWebsite?: TargetWebsite) {
  if (!targetWebsite) {
    return;
  }

  if (brandType === BrandType.company && targetWebsite !== "trilayer") {
    throw new Error("TriLayer Systems only supports targetWebsite trilayer.");
  }

  if (brandType === BrandType.personal && targetWebsite !== "kggdev") {
    throw new Error("KGGDev only supports targetWebsite kggdev.");
  }
}

export async function listGenerations(filters?: { brandId?: string; type?: GenerationType }) {
  await ensureDatabase();

  return prisma.generation.findMany({
    where: {
      brandId: filters?.brandId,
      type: filters?.type,
    },
    include: {
      brand: {
        select: {
          id: true,
          name: true,
          slug: true,
          type: true,
        },
      },
      promptTemplate: {
        select: {
          id: true,
          name: true,
          version: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function createGeneration(input: CreateGenerationInput) {
  await ensureDatabase();

  const brand = await getBrandById(input.brandId);

  if (!brand || !brand.isActive) {
    throw new Error("Brand not found.");
  }

  assertBrandMatchesType(brand.type, input.type);
  assertTargetWebsiteMatchesBrand(brand.type, input.targetWebsite);

  const resolvedTargetWebsite = input.targetWebsite ?? inferTargetWebsite(brand.type);

  const prompt = await buildPrompt({
    brand,
    type: input.type,
    topic: input.topic,
    keywordsPrimary: input.keywordsPrimary,
    keywordsSecondary: input.keywordsSecondary,
    searchIntent: input.searchIntent,
    targetWebsite: resolvedTargetWebsite,
    targetUrl: input.targetUrl,
    inputContext: input.inputContext,
  });

  const model = getModelForType(input.type);
  const expectedOutputTokens = getExpectedOutputTokens(input.type);
  const estimated = estimateRequestCostUsd({
    model,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    expectedOutputTokens,
  });

  const budgetStatus = await getBudgetStatus();
  const projectedSpend = Number((budgetStatus.spentUsd + estimated.estimatedCostUsd).toFixed(6));
  const wouldExceedBudget = projectedSpend > budgetStatus.limitUsd;

  if (budgetStatus.blocked || wouldExceedBudget) {
    const blockedGeneration = await prisma.generation.create({
      data: {
        brandId: brand.id,
        type: input.type,
        topic: input.topic,
        keywordsPrimary: input.keywordsPrimary,
        keywordsSecondary: input.keywordsSecondary,
        searchIntent: input.searchIntent,
        targetWebsite: resolvedTargetWebsite,
        targetUrl: input.targetUrl,
        inputContext: input.inputContext,
        model,
        promptTemplateId: prompt.promptTemplateId,
        status: GenerationStatus.blocked,
        estimatedCostUsd: estimated.estimatedCostUsd,
        actualCostUsd: 0,
      },
    });

    await prisma.apiUsageLog.create({
      data: {
        generationId: blockedGeneration.id,
        brandId: brand.id,
        provider: getOpenAIApiKey() ? "openai" : "mock",
        model,
        requestType: input.type,
        inputTokens: estimated.inputTokens,
        outputTokens: estimated.outputTokens,
        estimatedCostUsd: estimated.estimatedCostUsd,
        actualCostUsd: 0,
        wasBlocked: true,
        blockReason: "Monthly budget exceeded.",
      },
    });

    return {
      generation: blockedGeneration,
      provider: getOpenAIApiKey() ? "openai" : "mock",
      budget: {
        ...budgetStatus,
        warning: true,
        blocked: true,
      },
      blocked: true,
      message: "Monthly API budget reached.",
    };
  }

  try {
    const result = await generateContent({
      model,
      type: input.type,
      brandName: brand.name,
      topic: input.topic,
      keywordsPrimary: input.keywordsPrimary,
      keywordsSecondary: input.keywordsSecondary,
      searchIntent: input.searchIntent,
      targetWebsite: resolvedTargetWebsite,
      targetUrl: input.targetUrl,
      inputContext: input.inputContext,
      systemPrompt: prompt.systemPrompt,
      userPrompt: prompt.userPrompt,
      maxOutputTokens: expectedOutputTokens,
    });

    const actualCostUsd = calculateActualCostUsd({
      model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
    });

    const created = await prisma.$transaction(async (transaction) => {
      const generation = await transaction.generation.create({
        data: {
          brandId: brand.id,
          type: input.type,
          topic: input.topic,
          keywordsPrimary: input.keywordsPrimary,
          keywordsSecondary: input.keywordsSecondary,
          searchIntent: input.searchIntent,
          targetWebsite: resolvedTargetWebsite,
          targetUrl: input.targetUrl,
          inputContext: input.inputContext,
          outputText: result.text,
          model,
          promptTemplateId: prompt.promptTemplateId,
          status: GenerationStatus.success,
          estimatedCostUsd: estimated.estimatedCostUsd,
          actualCostUsd,
        },
      });

      const usageLog = await transaction.apiUsageLog.create({
        data: {
          generationId: generation.id,
          brandId: brand.id,
          provider: result.provider,
          model,
          requestType: input.type,
          inputTokens: result.inputTokens,
          outputTokens: result.outputTokens,
          estimatedCostUsd: estimated.estimatedCostUsd,
          actualCostUsd,
          wasBlocked: false,
        },
      });

      return { generation, usageLog };
    });

    const updatedBudget = await getBudgetStatus();

    return {
      generation: created.generation,
      usageLog: created.usageLog,
      provider: created.usageLog.provider,
      seo: {
        keywordsPrimary: created.generation.keywordsPrimary,
        keywordsSecondary: created.generation.keywordsSecondary,
        searchIntent: created.generation.searchIntent,
        targetWebsite: created.generation.targetWebsite,
        targetUrl: created.generation.targetUrl,
      },
      budget: updatedBudget,
      blocked: false,
      warning: updatedBudget.warning,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown generation error.";

    const failedGeneration = await prisma.generation.create({
      data: {
        brandId: brand.id,
        type: input.type,
        topic: input.topic,
        keywordsPrimary: input.keywordsPrimary,
        keywordsSecondary: input.keywordsSecondary,
        searchIntent: input.searchIntent,
        targetWebsite: resolvedTargetWebsite,
        targetUrl: input.targetUrl,
        inputContext: input.inputContext,
        model,
        promptTemplateId: prompt.promptTemplateId,
        status: GenerationStatus.error,
        estimatedCostUsd: estimated.estimatedCostUsd,
        actualCostUsd: 0,
      },
    });

    await prisma.apiUsageLog.create({
      data: {
        generationId: failedGeneration.id,
        brandId: brand.id,
        provider: getOpenAIApiKey() ? "openai" : "mock",
        model,
        requestType: input.type,
        inputTokens: estimated.inputTokens,
        outputTokens: 0,
        estimatedCostUsd: estimated.estimatedCostUsd,
        actualCostUsd: 0,
        wasBlocked: false,
        blockReason: message,
      },
    });

    throw new Error(message);
  }
}
