import type { GenerationType, SearchIntent, TargetWebsite } from "@prisma/client";

import { estimateTokensFromText, type SupportedModel } from "@/lib/ai/cost-estimator";
import { getOpenAIApiKey } from "@/lib/env";

type GenerateContentInput = {
  model: SupportedModel;
  type: GenerationType;
  brandName: string;
  topic: string;
  keywordsPrimary?: string | null;
  keywordsSecondary?: string | null;
  searchIntent?: SearchIntent | null;
  targetWebsite?: TargetWebsite | null;
  targetUrl?: string | null;
  inputContext?: string | null;
  systemPrompt: string;
  userPrompt: string;
  maxOutputTokens: number;
};

export type GenerateContentResult = {
  text: string;
  inputTokens: number;
  outputTokens: number;
  provider: "openai" | "mock";
  model: SupportedModel;
};

function buildMockText(
  input: Pick<
    GenerateContentInput,
    | "type"
    | "brandName"
    | "topic"
    | "keywordsPrimary"
    | "keywordsSecondary"
    | "searchIntent"
    | "targetWebsite"
    | "targetUrl"
    | "inputContext"
  >,
) {
  const contextLine = input.inputContext?.trim()
    ? `Contexto adicional: ${input.inputContext.trim()}`
    : "Contexto adicional: sin detalles extra.";
  const primaryKeyword = input.keywordsPrimary?.trim() || "no definida";
  const secondaryKeywords = input.keywordsSecondary?.trim() || "no definidas";
  const targetWebsite = input.targetWebsite ?? "no definido";
  const searchIntent = input.searchIntent ?? "no definida";
  const targetUrl = input.targetUrl?.trim() || "no especificada";

  if (input.type === "content_idea") {
    return [
      `Ideas de contenido para ${input.brandName} sobre "${input.topic}":`,
      "1. Mito comun sobre el tema y tu punto de vista.",
      "2. Error frecuente que la audiencia comete.",
      "3. Framework simple de 3 pasos para avanzar.",
      "4. Caso real o experiencia corta relacionada.",
      "5. Lista de herramientas o buenas practicas.",
      "6. Trend actual conectado con tu nicho.",
      "7. Pregunta polemica para generar conversacion.",
      "8. Mini tutorial accionable.",
      "9. Comparativa antes vs despues.",
      "10. Opinion fuerte con aprendizaje final.",
      contextLine,
    ].join("\n");
  }

  if (input.type === "linkedin_personal") {
    return [
      `Durante mucho tiempo pense que "${input.topic}" era solo una tarea mas.`,
      "",
      "Con el tiempo entendi que ahi suele estar la diferencia entre publicar por publicar y construir autoridad de verdad.",
      "",
      contextLine,
      "",
      "Hoy, si tuviera que resumirlo en una idea, seria esta:",
      "la claridad gana mas confianza que la complejidad.",
      "",
      "Eso cambia como escribimos, como explicamos y como conectamos con la audiencia.",
      "",
      "Tu tambien lo has visto asi o lo vives distinto?",
    ].join("\n");
  }

  if (input.type === "seo_post") {
    return [
      `Hook: ${input.topic} puede convertirse en una oportunidad real de posicionamiento para ${targetWebsite}.`,
      "",
      `Keyword principal: ${primaryKeyword}`,
      `Keywords secundarias: ${secondaryKeywords}`,
      `Intencion: ${searchIntent}`,
      `URL objetivo: ${targetUrl}`,
      "",
      "H1 sugerido: " + input.topic,
      "H2 sugeridos:",
      "- Problema que resuelve",
      "- Enfoque recomendado",
      "- Siguiente paso",
      "",
      "Borrador:",
      `Cuando trabajamos ${input.topic} con una estrategia clara, es mas facil atraer trafico relevante y convertirlo en conversaciones reales.`,
      `La keyword principal "${primaryKeyword}" debe aparecer de forma natural, acompanada por variaciones como ${secondaryKeywords}.`,
      contextLine,
      "CTA: Solicita una conversacion o revisa el servicio relacionado.",
    ].join("\n");
  }

  if (input.type === "seo_article") {
    return [
      `H1: ${input.topic}`,
      "",
      `Keyword principal: ${primaryKeyword}`,
      `Keywords secundarias: ${secondaryKeywords}`,
      `Intencion de busqueda: ${searchIntent}`,
      `Sitio objetivo: ${targetWebsite}`,
      `URL objetivo: ${targetUrl}`,
      "",
      "Hook inicial:",
      `Si quieres posicionar ${primaryKeyword} sin sonar forzado, necesitas una estructura editorial que conecte con la intencion de busqueda correcta.`,
      "",
      "H2: Por que este tema importa",
      `La combinacion entre ${primaryKeyword} y keywords secundarias bien integradas ayuda a mejorar relevancia y claridad para el usuario.`,
      "",
      "H2: Como enfocarlo",
      `${contextLine} Conviene usar ejemplos reales, lenguaje profesional y un CTA claro orientado a negocio o autoridad tecnica.`,
      "",
      "H2: Cierre",
      "CTA: Lleva este enfoque a tu sitio, servicio o portfolio con una pagina optimizada y convincente.",
    ].join("\n");
  }

  if (input.type === "landing_copy") {
    return [
      `Hero headline: ${input.topic}`,
      `Subheadline: Posiciona mejor ${primaryKeyword} con una propuesta clara, persuasiva y orientada a conversion.`,
      "",
      `Sitio objetivo: ${targetWebsite}`,
      `URL objetivo: ${targetUrl}`,
      `Keywords secundarias: ${secondaryKeywords}`,
      "",
      "Bloque de beneficios:",
      "1. Claridad de propuesta de valor.",
      "2. Lenguaje profesional y persuasivo.",
      "3. Estructura pensada para SEO y conversion.",
      "",
      `${contextLine}`,
      "",
      "CTA principal: Agenda una llamada o solicita una propuesta.",
    ].join("\n");
  }

  return [
    `${input.brandName} comparte una idea clave sobre "${input.topic}".`,
    "",
    "Cuando una empresa comunica con claridad, su propuesta de valor se entiende mas rapido y genera mejores conversaciones.",
    "",
    contextLine,
    "",
    "Por eso, en lugar de complicar el mensaje, conviene enfocarlo en el problema real, el resultado esperado y el siguiente paso.",
    "",
    "Si este tema tambien es prioridad para tu equipo, vale la pena convertirlo en una linea consistente de contenido.",
  ].join("\n");
}

function extractOutputText(data: unknown) {
  if (!data || typeof data !== "object") {
    return "";
  }

  const response = data as {
    output_text?: string;
    output?: Array<{
      content?: Array<{
        type?: string;
        text?: string;
      }>;
    }>;
  };

  if (typeof response.output_text === "string" && response.output_text.trim()) {
    return response.output_text.trim();
  }

  const textChunks =
    response.output
      ?.flatMap((item) => item.content ?? [])
      .filter((item) => item.type === "output_text" && typeof item.text === "string")
      .map((item) => item.text?.trim())
      .filter(Boolean) ?? [];

  return textChunks.join("\n\n").trim();
}

export async function generateContent(input: GenerateContentInput): Promise<GenerateContentResult> {
  const apiKey = getOpenAIApiKey();

  if (!apiKey) {
    const text = buildMockText(input);

    return {
      text,
      inputTokens: estimateTokensFromText(`${input.systemPrompt}\n${input.userPrompt}`),
      outputTokens: estimateTokensFromText(text),
      provider: "mock",
      model: input.model,
    };
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: input.model,
      max_output_tokens: input.maxOutputTokens,
      input: [
        {
          role: "system",
          content: [{ type: "input_text", text: input.systemPrompt }],
        },
        {
          role: "user",
          content: [{ type: "input_text", text: input.userPrompt }],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI request failed: ${response.status} ${errorText}`);
  }

  const data = (await response.json()) as {
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
    };
  };

  const text = extractOutputText(data);

  if (!text) {
    throw new Error("OpenAI did not return any text output.");
  }

  return {
    text,
    inputTokens:
      data.usage?.input_tokens ?? estimateTokensFromText(`${input.systemPrompt}\n${input.userPrompt}`),
    outputTokens: data.usage?.output_tokens ?? estimateTokensFromText(text),
    provider: "openai",
    model: input.model,
  };
}
