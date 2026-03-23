import { prisma, ensureDatabase } from "@/lib/db/prisma";
import { getMonthlyBudgetUsd } from "@/lib/env";

function getMonthRange(referenceDate = new Date()) {
  const start = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);
  const end = new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 1);

  return { start, end };
}

export async function getMonthlyBudgetLimitUsd() {
  await ensureDatabase();

  const envLimit = getMonthlyBudgetUsd();
  const setting = await prisma.appSetting.findUnique({
    where: { key: "monthly_budget_usd" },
  });

  const parsedSetting = Number(setting?.value ?? Number.NaN);

  if (Number.isFinite(parsedSetting) && parsedSetting > 0) {
    return parsedSetting;
  }

  if (Number.isFinite(envLimit) && envLimit > 0) {
    return envLimit;
  }

  return 5;
}

export async function getMonthlySpentUsd(referenceDate = new Date()) {
  await ensureDatabase();

  const { start, end } = getMonthRange(referenceDate);
  const usageLogs = await prisma.apiUsageLog.findMany({
    where: {
      createdAt: {
        gte: start,
        lt: end,
      },
      wasBlocked: false,
    },
    select: {
      actualCostUsd: true,
      estimatedCostUsd: true,
    },
  });

  const spentUsd = usageLogs.reduce((total, log) => {
    return total + (log.actualCostUsd ?? log.estimatedCostUsd ?? 0);
  }, 0);

  return Number(spentUsd.toFixed(6));
}

export async function getBudgetStatus(referenceDate = new Date()) {
  const limitUsd = await getMonthlyBudgetLimitUsd();
  const spentUsd = await getMonthlySpentUsd(referenceDate);
  const percentUsed = limitUsd > 0 ? Number(((spentUsd / limitUsd) * 100).toFixed(2)) : 0;
  const remainingUsd = Number(Math.max(limitUsd - spentUsd, 0).toFixed(6));

  return {
    limitUsd,
    spentUsd,
    remainingUsd,
    percentUsed,
    warning: percentUsed >= 80,
    blocked: percentUsed >= 100,
  };
}

export function getMonthRangeForQueries(referenceDate = new Date()) {
  return getMonthRange(referenceDate);
}
