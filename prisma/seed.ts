import { PrismaClient, BrandType } from "@prisma/client";
import type { GenerationType } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const personalBrand = await prisma.brand.upsert({
    where: { slug: "personal" },
    update: {
      name: "KGGDev",
      type: BrandType.personal,
    },
    create: {
      name: "KGGDev",
      slug: "personal",
      type: BrandType.personal,
      isActive: true,
    },
  });

  const triLayerBrand = await prisma.brand.upsert({
    where: { slug: "trilayer" },
    update: {
      name: "TriLayer Systems",
      type: BrandType.company,
    },
    create: {
      name: "TriLayer Systems",
      slug: "trilayer",
      type: BrandType.company,
      isActive: true,
    },
  });

  await prisma.appSetting.upsert({
    where: { key: "monthly_budget_usd" },
    update: { value: "5" },
    create: { key: "monthly_budget_usd", value: "5" },
  });

  const templates = [
    {
      brandId: personalBrand.id,
      type: "content_idea" as GenerationType,
      name: "Ideas personal",
    },
    {
      brandId: personalBrand.id,
      type: "linkedin_personal" as GenerationType,
      name: "LinkedIn personal",
    },
    {
      brandId: triLayerBrand.id,
      type: "content_idea" as GenerationType,
      name: "Ideas TriLayer",
    },
    {
      brandId: triLayerBrand.id,
      type: "linkedin_company" as GenerationType,
      name: "LinkedIn empresa",
    },
    {
      brandId: personalBrand.id,
      type: "seo_post" as GenerationType,
      name: "SEO post KGGDev",
    },
    {
      brandId: personalBrand.id,
      type: "seo_article" as GenerationType,
      name: "SEO article KGGDev",
    },
    {
      brandId: personalBrand.id,
      type: "landing_copy" as GenerationType,
      name: "Landing copy KGGDev",
    },
    {
      brandId: triLayerBrand.id,
      type: "seo_post" as GenerationType,
      name: "SEO post TriLayer",
    },
    {
      brandId: triLayerBrand.id,
      type: "seo_article" as GenerationType,
      name: "SEO article TriLayer",
    },
    {
      brandId: triLayerBrand.id,
      type: "landing_copy" as GenerationType,
      name: "Landing copy TriLayer",
    },
  ];

  for (const template of templates) {
    await prisma.promptTemplate.upsert({
      where: {
        id: `${template.brandId}-${template.type}`,
      },
      update: {},
      create: {
        id: `${template.brandId}-${template.type}`,
        brandId: template.brandId,
        type: template.type,
        name: template.name,
        systemPrompt: "Placeholder base prompt.",
        userPromptTemplate: "Tema: {{topic}}",
      },
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
