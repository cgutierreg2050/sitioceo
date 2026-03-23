import type { Brand, GenerationType, PromptTemplate, SearchIntent, TargetWebsite } from "@prisma/client";

import { ensureDatabase, prisma } from "@/lib/db/prisma";

type PromptContext = {
  brand: Brand;
  type: GenerationType;
  topic: string;
  keywordsPrimary?: string | null;
  keywordsSecondary?: string | null;
  searchIntent?: SearchIntent | null;
  targetWebsite?: TargetWebsite | null;
  targetUrl?: string | null;
  inputContext?: string | null;
};

function renderTemplate(template: string, context: Record<string, string>) {
  return Object.entries(context).reduce((result, [key, value]) => {
    return result.replaceAll(`{{${key}}}`, value);
  }, template);
}

function getFallbackPrompt(type: GenerationType) {
  if (type === "content_idea") {
    return {
      name: "Ideas default",
      systemPrompt:
        "Eres un estratega de contenido. Genera ideas claras y utilizables para LinkedIn.",
      userPromptTemplate:
        "Marca: {{brandName}}\nTema: {{topic}}\nContexto: {{inputContext}}\nGenera 10 ideas breves de contenido en espanol.",
    };
  }

  if (type === "linkedin_personal") {
    return {
      name: "LinkedIn personal default",
      systemPrompt:
        "Eres un ghostwriter para LinkedIn personal. Escribe con voz cercana, clara y profesional.",
      userPromptTemplate:
        "Marca: {{brandName}}\nTema: {{topic}}\nContexto: {{inputContext}}\nGenera un borrador de post para LinkedIn personal en espanol.",
    };
  }

  if (type === "seo_post") {
    return {
      name: "SEO post default",
      systemPrompt:
        "Eres un experto en SEO y marketing de contenido.",
      userPromptTemplate:
        "Genera contenido optimizado para SEO basado en:\n- Tema: {{topic}}\n- Keyword principal: {{keywordsPrimary}}\n- Keywords secundarias: {{keywordsSecondary}}\n- Intencion de busqueda: {{searchIntent}}\n- Sitio objetivo: {{targetWebsite}}\n- URL objetivo: {{targetUrl}}\n- Contexto: {{inputContext}}\n\nDebe incluir:\n- Hook inicial atractivo\n- Uso natural de keywords\n- Estructura clara\n- Enfoque en posicionamiento y conversion\n- Lenguaje profesional y persuasivo\n- Si aplica, sugerencia de H1, H2 y CTA\n\nGenera un SEO post claro, persuasivo y profesional.",
    };
  }

  if (type === "seo_article") {
    return {
      name: "SEO article default",
      systemPrompt:
        "Eres un experto en SEO y marketing de contenido.",
      userPromptTemplate:
        "Genera contenido optimizado para SEO basado en:\n- Tema: {{topic}}\n- Keyword principal: {{keywordsPrimary}}\n- Keywords secundarias: {{keywordsSecondary}}\n- Intencion de busqueda: {{searchIntent}}\n- Sitio objetivo: {{targetWebsite}}\n- URL objetivo: {{targetUrl}}\n- Contexto: {{inputContext}}\n\nDebe incluir:\n- Hook inicial atractivo\n- Uso natural de keywords\n- Estructura clara\n- Enfoque en posicionamiento y conversion\n- Lenguaje profesional y persuasivo\n- Si aplica, sugerencia de H1, H2 y CTA\n\nGenera un articulo SEO incluyendo H1, H2 y CTA.",
    };
  }

  if (type === "landing_copy") {
    return {
      name: "Landing copy default",
      systemPrompt:
        "Eres un experto en SEO y marketing de contenido.",
      userPromptTemplate:
        "Genera contenido optimizado para SEO basado en:\n- Tema: {{topic}}\n- Keyword principal: {{keywordsPrimary}}\n- Keywords secundarias: {{keywordsSecondary}}\n- Intencion de busqueda: {{searchIntent}}\n- Sitio objetivo: {{targetWebsite}}\n- URL objetivo: {{targetUrl}}\n- Contexto: {{inputContext}}\n\nDebe incluir:\n- Hook inicial atractivo\n- Uso natural de keywords\n- Estructura clara\n- Enfoque en posicionamiento y conversion\n- Lenguaje profesional y persuasivo\n- Si aplica, sugerencia de H1, H2 y CTA\n\nGenera copy optimizado para conversion incluyendo propuesta de valor, beneficios y CTA.",
    };
  }

  return {
    name: "LinkedIn empresa default",
    systemPrompt:
      "Eres un ghostwriter para LinkedIn de empresa. Escribe con tono institucional, concreto y orientado a negocio.",
    userPromptTemplate:
      "Marca: {{brandName}}\nTema: {{topic}}\nContexto: {{inputContext}}\nGenera un borrador de post para LinkedIn empresa en espanol.",
  };
}

function getBrandSeoInstructions(targetWebsite: TargetWebsite | null | undefined, brand: Brand) {
  if (targetWebsite === "trilayer") {
    return [
      "Marca objetivo: TriLayer Systems.",
      "Tono: comercial, confiable, consultivo y orientado a negocio.",
      "Enfoque: servicios, automatizacion, DevOps, ciberseguridad y transformacion digital.",
      "Prioriza conversion, claridad de servicios y autoridad tecnica.",
    ].join("\n");
  }

  if (targetWebsite === "kggdev" || brand.slug === "personal") {
    return [
      "Marca objetivo: KGGDev.",
      "Tono: profesional, cercano, tecnico y con enfoque de marca personal.",
      "Enfoque: portafolio, experiencia tecnica, proyectos y posicionamiento profesional.",
      "Prioriza credibilidad, expertise y diferenciacion personal.",
    ].join("\n");
  }

  return `Marca objetivo: ${brand.name}. Usa un tono profesional y alineado a la marca.`;
}

export async function getActivePromptTemplate(
  brandId: string,
  type: GenerationType,
): Promise<PromptTemplate | null> {
  await ensureDatabase();

  return prisma.promptTemplate.findFirst({
    where: {
      brandId,
      type,
      isActive: true,
    },
    orderBy: [{ version: "desc" }, { createdAt: "desc" }],
  });
}

export async function buildPrompt(context: PromptContext) {
  const template = await getActivePromptTemplate(context.brand.id, context.type);
  const fallback = getFallbackPrompt(context.type);

  const activePrompt = template ?? {
    id: null,
    systemPrompt: fallback.systemPrompt,
    userPromptTemplate: fallback.userPromptTemplate,
    version: 1,
  };

  const userPrompt = renderTemplate(activePrompt.userPromptTemplate, {
    brandName: context.brand.name,
    topic: context.topic,
    keywordsPrimary: context.keywordsPrimary?.trim() || "No especificada",
    keywordsSecondary: context.keywordsSecondary?.trim() || "No especificadas",
    searchIntent: context.searchIntent ?? "No especificada",
    targetWebsite: context.targetWebsite ?? "No especificado",
    targetUrl: context.targetUrl?.trim() || "No especificada",
    inputContext: context.inputContext?.trim() || "Sin contexto adicional.",
  });

  const systemPrompt =
    context.type === "seo_post" ||
    context.type === "seo_article" ||
    context.type === "landing_copy"
      ? `${activePrompt.systemPrompt}\n\n${getBrandSeoInstructions(context.targetWebsite, context.brand)}`
      : activePrompt.systemPrompt;

  return {
    promptTemplateId: activePrompt.id,
    promptVersion: activePrompt.version,
    systemPrompt,
    userPrompt,
  };
}
