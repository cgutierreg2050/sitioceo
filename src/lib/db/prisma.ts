import { BrandType, PrismaClient, TargetWebsite } from "@prisma/client";
import type { GenerationType } from "@prisma/client";

import { getMonthlyBudgetUsd } from "@/lib/env";

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
  prismaInitPromise?: Promise<void>;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

async function createTables() {
  await prisma.$executeRawUnsafe("PRAGMA foreign_keys = ON;");

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "brands" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "name" TEXT NOT NULL,
      "slug" TEXT NOT NULL UNIQUE,
      "type" TEXT NOT NULL,
      "description" TEXT,
      "toneOfVoice" TEXT,
      "targetAudience" TEXT,
      "linkedinStyle" TEXT,
      "contextNotes" TEXT,
      "isActive" BOOLEAN NOT NULL DEFAULT 1,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "prompt_templates" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "brandId" TEXT,
      "type" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "systemPrompt" TEXT NOT NULL,
      "userPromptTemplate" TEXT NOT NULL,
      "isActive" BOOLEAN NOT NULL DEFAULT 1,
      "version" INTEGER NOT NULL DEFAULT 1,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "prompt_templates_brandId_fkey"
        FOREIGN KEY ("brandId") REFERENCES "brands" ("id") ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "generations" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "brandId" TEXT NOT NULL,
      "type" TEXT NOT NULL,
      "topic" TEXT NOT NULL,
      "keywordsPrimary" TEXT,
      "keywordsSecondary" TEXT,
      "searchIntent" TEXT,
      "targetWebsite" TEXT,
      "targetUrl" TEXT,
      "inputContext" TEXT,
      "outputText" TEXT,
      "model" TEXT,
      "promptTemplateId" TEXT,
      "status" TEXT NOT NULL DEFAULT 'success',
      "estimatedCostUsd" REAL,
      "actualCostUsd" REAL,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "generations_brandId_fkey"
        FOREIGN KEY ("brandId") REFERENCES "brands" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "generations_promptTemplateId_fkey"
        FOREIGN KEY ("promptTemplateId") REFERENCES "prompt_templates" ("id") ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "api_usage_logs" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "generationId" TEXT,
      "brandId" TEXT,
      "provider" TEXT NOT NULL,
      "model" TEXT NOT NULL,
      "requestType" TEXT NOT NULL,
      "inputTokens" INTEGER,
      "outputTokens" INTEGER,
      "estimatedCostUsd" REAL,
      "actualCostUsd" REAL,
      "wasBlocked" BOOLEAN NOT NULL DEFAULT 0,
      "blockReason" TEXT,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "api_usage_logs_generationId_fkey"
        FOREIGN KEY ("generationId") REFERENCES "generations" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT "api_usage_logs_brandId_fkey"
        FOREIGN KEY ("brandId") REFERENCES "brands" ("id") ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "app_settings" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "key" TEXT NOT NULL UNIQUE,
      "value" TEXT NOT NULL,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

async function ensureGenerationColumns() {
  const columns = (await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `PRAGMA table_info("generations");`,
  )).map((column) => column.name);

  const missingColumns = [
    { name: "keywordsPrimary", definition: `"keywordsPrimary" TEXT` },
    { name: "keywordsSecondary", definition: `"keywordsSecondary" TEXT` },
    { name: "searchIntent", definition: `"searchIntent" TEXT` },
    { name: "targetWebsite", definition: `"targetWebsite" TEXT` },
    { name: "targetUrl", definition: `"targetUrl" TEXT` },
  ].filter((column) => !columns.includes(column.name));

  for (const column of missingColumns) {
    await prisma.$executeRawUnsafe(`ALTER TABLE "generations" ADD COLUMN ${column.definition};`);
  }
}

function getDefaultPrompt(type: GenerationType, brandName: string) {
  if (type === "content_idea") {
    return {
      name: `Ideas ${brandName}`,
      systemPrompt:
        "Eres un estratega de contenido enfocado en LinkedIn. Genera ideas claras, concretas y accionables.",
      userPromptTemplate:
        "Marca: {{brandName}}\nTema: {{topic}}\nContexto adicional: {{inputContext}}\nGenera 10 ideas breves de contenido en espanol.",
    };
  }

  if (type === "linkedin_personal") {
    return {
      name: `LinkedIn personal ${brandName}`,
      systemPrompt:
        "Eres un ghostwriter para LinkedIn personal. Escribe con tono humano, claro y profesional.",
      userPromptTemplate:
        "Marca: {{brandName}}\nTema: {{topic}}\nContexto adicional: {{inputContext}}\nCrea un borrador de post para LinkedIn personal en espanol.",
    };
  }

  if (type === "seo_post") {
    return {
      name: `SEO post ${brandName}`,
      systemPrompt:
        "Eres un experto en SEO y marketing de contenido. Genera una pieza corta optimizada para posicionamiento y conversion.",
      userPromptTemplate:
        "Tema: {{topic}}\nKeyword principal: {{keywordsPrimary}}\nKeywords secundarias: {{keywordsSecondary}}\nIntencion: {{searchIntent}}\nSitio objetivo: {{targetWebsite}}\nURL objetivo: {{targetUrl}}\nContexto: {{inputContext}}\nGenera un SEO post claro, persuasivo y profesional.",
    };
  }

  if (type === "seo_article") {
    return {
      name: `SEO article ${brandName}`,
      systemPrompt:
        "Eres un experto en SEO y contenido editorial. Genera un articulo con estructura clara, H1, H2 y CTA.",
      userPromptTemplate:
        "Tema: {{topic}}\nKeyword principal: {{keywordsPrimary}}\nKeywords secundarias: {{keywordsSecondary}}\nIntencion: {{searchIntent}}\nSitio objetivo: {{targetWebsite}}\nURL objetivo: {{targetUrl}}\nContexto: {{inputContext}}\nGenera un articulo SEO persuasivo con enfoque en posicionamiento y conversion.",
    };
  }

  if (type === "landing_copy") {
    return {
      name: `Landing copy ${brandName}`,
      systemPrompt:
        "Eres un experto en SEO, CRO y copywriting para landing pages. Escribe texto claro, convincente y orientado a conversion.",
      userPromptTemplate:
        "Tema: {{topic}}\nKeyword principal: {{keywordsPrimary}}\nKeywords secundarias: {{keywordsSecondary}}\nIntencion: {{searchIntent}}\nSitio objetivo: {{targetWebsite}}\nURL objetivo: {{targetUrl}}\nContexto: {{inputContext}}\nGenera copy de landing con encabezado, beneficios, estructura y CTA.",
    };
  }

  return {
    name: `LinkedIn empresa ${brandName}`,
    systemPrompt:
      "Eres un ghostwriter para LinkedIn de empresa. Escribe con tono institucional, claro y orientado a negocio.",
    userPromptTemplate:
      "Marca: {{brandName}}\nTema: {{topic}}\nContexto adicional: {{inputContext}}\nCrea un borrador de post para LinkedIn empresa en espanol.",
  };
}

async function seedDefaults() {
  const brands = [
    { slug: "personal", name: "KGGDev", type: BrandType.personal },
    { slug: "trilayer", name: "TriLayer Systems", type: BrandType.company },
  ];

  for (const brandData of brands) {
    const brand = await prisma.brand.upsert({
      where: { slug: brandData.slug },
      update: { name: brandData.name, type: brandData.type, isActive: true },
      create: { ...brandData, isActive: true },
    });

    const allowedTypes =
      brand.type === BrandType.personal
        ? [
            "content_idea",
            "linkedin_personal",
            "seo_post",
            "seo_article",
            "landing_copy",
          ] satisfies GenerationType[]
        : [
            "content_idea",
            "linkedin_company",
            "seo_post",
            "seo_article",
            "landing_copy",
          ] satisfies GenerationType[];

    for (const type of allowedTypes) {
      const existingTemplate = await prisma.promptTemplate.findFirst({
        where: { brandId: brand.id, type, isActive: true },
      });

      if (!existingTemplate) {
        const prompt = getDefaultPrompt(type, brand.name);

        await prisma.promptTemplate.create({
          data: {
            brandId: brand.id,
            type,
            name: prompt.name,
            systemPrompt: prompt.systemPrompt,
            userPromptTemplate: prompt.userPromptTemplate,
            isActive: true,
            version: 1,
          },
        });
      }
    }
  }

  await prisma.appSetting.upsert({
    where: { key: "monthly_budget_usd" },
    update: { value: String(getMonthlyBudgetUsd()) },
    create: {
      key: "monthly_budget_usd",
      value: String(getMonthlyBudgetUsd()),
    },
  });

  await prisma.appSetting.upsert({
    where: { key: "default_target_website_personal" },
    update: { value: TargetWebsite.kggdev },
    create: {
      key: "default_target_website_personal",
      value: TargetWebsite.kggdev,
    },
  });

  await prisma.appSetting.upsert({
    where: { key: "default_target_website_company" },
    update: { value: TargetWebsite.trilayer },
    create: {
      key: "default_target_website_company",
      value: TargetWebsite.trilayer,
    },
  });
}

export async function ensureDatabase() {
  if (!globalForPrisma.prismaInitPromise) {
    globalForPrisma.prismaInitPromise = (async () => {
      await createTables();
      await ensureGenerationColumns();
      await seedDefaults();
    })();
  }

  await globalForPrisma.prismaInitPromise;
}
