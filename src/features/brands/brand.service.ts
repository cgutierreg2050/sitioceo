import { Brand } from "@prisma/client";

import { ensureDatabase, prisma } from "@/lib/db/prisma";

export async function listBrands() {
  await ensureDatabase();

  return prisma.brand.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function getBrandById(id: string): Promise<Brand | null> {
  await ensureDatabase();

  return prisma.brand.findUnique({
    where: { id },
  });
}
