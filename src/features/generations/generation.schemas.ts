import type { GenerationType, SearchIntent, TargetWebsite } from "@prisma/client";

const allowedTypes = new Set<GenerationType>([
  "content_idea",
  "linkedin_personal",
  "linkedin_company",
  "seo_post",
  "seo_article",
  "landing_copy",
]);

const seoTypes = new Set<GenerationType>([
  "seo_post",
  "seo_article",
  "landing_copy",
]);

const allowedSearchIntents = new Set<SearchIntent>([
  "informational",
  "commercial",
  "transactional",
]);

const allowedTargetWebsites = new Set<TargetWebsite>(["trilayer", "kggdev"]);

export type CreateGenerationInput = {
  brandId: string;
  type: GenerationType;
  topic: string;
  keywordsPrimary?: string;
  keywordsSecondary?: string;
  searchIntent?: SearchIntent;
  targetWebsite?: TargetWebsite;
  targetUrl?: string;
  inputContext?: string;
};

export function parseCreateGenerationInput(payload: unknown): CreateGenerationInput {
  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid JSON body.");
  }

  const body = payload as Record<string, unknown>;
  const brandId = typeof body.brandId === "string" ? body.brandId.trim() : "";
  const type = typeof body.type === "string" ? body.type : "";
  const topic = typeof body.topic === "string" ? body.topic.trim() : "";
  const keywordsPrimary = typeof body.keywordsPrimary === "string" ? body.keywordsPrimary.trim() : undefined;
  const keywordsSecondary =
    typeof body.keywordsSecondary === "string" ? body.keywordsSecondary.trim() : undefined;
  const searchIntent = typeof body.searchIntent === "string" ? body.searchIntent : undefined;
  const targetWebsite = typeof body.targetWebsite === "string" ? body.targetWebsite : undefined;
  const targetUrl = typeof body.targetUrl === "string" ? body.targetUrl.trim() : undefined;
  const inputContext = typeof body.inputContext === "string" ? body.inputContext.trim() : undefined;

  if (!brandId) {
    throw new Error("brandId is required.");
  }

  if (!allowedTypes.has(type as GenerationType)) {
    throw new Error("type is invalid.");
  }

  if (!topic) {
    throw new Error("topic is required.");
  }

  if (seoTypes.has(type as GenerationType)) {
    if (!keywordsPrimary) {
      throw new Error("keywordsPrimary is required for SEO generations.");
    }

    if (!searchIntent || !allowedSearchIntents.has(searchIntent as SearchIntent)) {
      throw new Error("searchIntent is invalid.");
    }

    if (!targetWebsite || !allowedTargetWebsites.has(targetWebsite as TargetWebsite)) {
      throw new Error("targetWebsite is invalid.");
    }
  }

  return {
    brandId,
    type: type as GenerationType,
    topic,
    keywordsPrimary,
    keywordsSecondary,
    searchIntent: searchIntent as SearchIntent | undefined,
    targetWebsite: targetWebsite as TargetWebsite | undefined,
    targetUrl,
    inputContext,
  };
}
