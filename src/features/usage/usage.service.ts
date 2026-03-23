import { prisma, ensureDatabase } from "@/lib/db/prisma";
import { getBudgetStatus, getMonthRangeForQueries } from "@/features/usage/budget.service";

export async function getUsageSummary(referenceDate = new Date()) {
  await ensureDatabase();

  const monthRange = getMonthRangeForQueries(referenceDate);
  const budget = await getBudgetStatus(referenceDate);

  const logs = await prisma.apiUsageLog.findMany({
    where: {
      createdAt: {
        gte: monthRange.start,
        lt: monthRange.end,
      },
    },
    include: {
      brand: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const generations = await prisma.generation.findMany({
    where: {
      createdAt: {
        gte: monthRange.start,
        lt: monthRange.end,
      },
    },
    select: {
      type: true,
      targetWebsite: true,
    },
  });

  const byBrandMap = new Map<string, { brandId: string; brandName: string; requests: number; spentUsd: number }>();
  const byTypeMap = new Map<string, { type: string; requests: number; spentUsd: number }>();

  for (const log of logs) {
    const cost = log.actualCostUsd ?? log.estimatedCostUsd ?? 0;

    if (log.brand) {
      const brandEntry = byBrandMap.get(log.brand.id) ?? {
        brandId: log.brand.id,
        brandName: log.brand.name,
        requests: 0,
        spentUsd: 0,
      };

      brandEntry.requests += 1;
      brandEntry.spentUsd = Number((brandEntry.spentUsd + cost).toFixed(6));
      byBrandMap.set(log.brand.id, brandEntry);
    }

    const typeEntry = byTypeMap.get(log.requestType) ?? {
      type: log.requestType,
      requests: 0,
      spentUsd: 0,
    };

    typeEntry.requests += 1;
    typeEntry.spentUsd = Number((typeEntry.spentUsd + cost).toFixed(6));
    byTypeMap.set(log.requestType, typeEntry);
  }

  const seoTypes = new Set(["seo_post", "seo_article", "landing_copy"]);
  const seoGenerations = generations.filter((generation) => seoTypes.has(generation.type));
  const seoByWebsiteMap = new Map<string, { website: string; count: number }>();
  const seoByTypeMap = new Map<string, { type: string; count: number }>();

  for (const generation of seoGenerations) {
    const website = generation.targetWebsite ?? "unspecified";
    const websiteEntry = seoByWebsiteMap.get(website) ?? {
      website,
      count: 0,
    };

    websiteEntry.count += 1;
    seoByWebsiteMap.set(website, websiteEntry);

    const typeEntry = seoByTypeMap.get(generation.type) ?? {
      type: generation.type,
      count: 0,
    };

    typeEntry.count += 1;
    seoByTypeMap.set(generation.type, typeEntry);
  }

  return {
    month: monthRange.start.toISOString().slice(0, 7),
    budget,
    totalRequests: logs.length,
    seoGenerations: seoGenerations.length,
    seoByWebsite: Array.from(seoByWebsiteMap.values()),
    seoByType: Array.from(seoByTypeMap.values()),
    byBrand: Array.from(byBrandMap.values()),
    byType: Array.from(byTypeMap.values()),
    recentLogs: logs.slice(0, 20),
  };
}
