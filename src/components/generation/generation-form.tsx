"use client";

import { useEffect, useMemo, useState } from "react";

type Brand = {
  id: string;
  name: string;
  slug: string;
  type: "personal" | "company";
};

type BrandResponse = {
  data: Brand[];
};

type SearchIntent = "informational" | "commercial" | "transactional";
type TargetWebsite = "trilayer" | "kggdev";
type GenerationType =
  | "content_idea"
  | "linkedin_personal"
  | "linkedin_company"
  | "seo_post"
  | "seo_article"
  | "landing_copy";

type GenerationResponse = {
  generation: {
    id: string;
    type: GenerationType;
    topic: string;
    keywordsPrimary: string | null;
    keywordsSecondary: string | null;
    searchIntent: SearchIntent | null;
    targetWebsite: TargetWebsite | null;
    targetUrl: string | null;
    outputText: string | null;
    model: string | null;
    actualCostUsd: number | null;
    estimatedCostUsd: number | null;
    status: string;
  };
  usageLog?: {
    provider: string;
  };
  provider?: string;
  blocked: boolean;
  warning?: boolean;
  message?: string;
  budget?: {
    warning: boolean;
    blocked: boolean;
    spentUsd: number;
    limitUsd: number;
  };
};

type GenerationOption = {
  value: GenerationType;
  label: string;
};

const STANDARD_OPTIONS: GenerationOption[] = [
  { value: "content_idea", label: "Ideas de contenido" },
  { value: "linkedin_personal", label: "Post LinkedIn personal" },
  { value: "linkedin_company", label: "Post LinkedIn empresa" },
];

const SEO_OPTIONS: GenerationOption[] = [
  { value: "seo_post", label: "SEO post" },
  { value: "seo_article", label: "SEO article" },
  { value: "landing_copy", label: "Landing copy" },
];

const SEARCH_INTENT_OPTIONS: Array<{ value: SearchIntent; label: string }> = [
  { value: "informational", label: "Informational" },
  { value: "commercial", label: "Commercial" },
  { value: "transactional", label: "Transactional" },
];

export function GenerationForm() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [mode, setMode] = useState<"standard" | "seo">("standard");
  const [brandId, setBrandId] = useState("");
  const [type, setType] = useState<GenerationType>("content_idea");
  const [topic, setTopic] = useState("");
  const [keywordsPrimary, setKeywordsPrimary] = useState("");
  const [keywordsSecondary, setKeywordsSecondary] = useState("");
  const [searchIntent, setSearchIntent] = useState<SearchIntent>("informational");
  const [targetWebsite, setTargetWebsite] = useState<TargetWebsite>("kggdev");
  const [targetUrl, setTargetUrl] = useState("");
  const [inputContext, setInputContext] = useState("");
  const [result, setResult] = useState<GenerationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingBrands, setLoadingBrands] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadBrands() {
      try {
        setLoadingBrands(true);
        const response = await fetch("/api/brands", { cache: "no-store" });
        const json = (await response.json()) as BrandResponse | { error?: string };

        if (!response.ok || !("data" in json)) {
          throw new Error(("error" in json && json.error) || "No se pudieron cargar las marcas.");
        }

        if (!cancelled) {
          setBrands(json.data);
          if (json.data[0]) {
            setBrandId(json.data[0].id);
          }
        }
      } catch (fetchError) {
        if (!cancelled) {
          setError(fetchError instanceof Error ? fetchError.message : "Error inesperado.");
        }
      } finally {
        if (!cancelled) {
          setLoadingBrands(false);
        }
      }
    }

    void loadBrands();

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedBrand = useMemo(
    () => brands.find((brand) => brand.id === brandId) ?? null,
    [brandId, brands],
  );

  const standardOptions = useMemo(() => {
    if (!selectedBrand) {
      return STANDARD_OPTIONS;
    }

    if (selectedBrand.type === "personal") {
      return STANDARD_OPTIONS.filter((option) => option.value !== "linkedin_company");
    }

    return STANDARD_OPTIONS.filter((option) => option.value !== "linkedin_personal");
  }, [selectedBrand]);

  const seoWebsiteOptions = useMemo(() => {
    if (!selectedBrand) {
      return [{ value: "kggdev" as const, label: "KGGDev" }];
    }

    return selectedBrand.type === "company"
      ? [{ value: "trilayer" as const, label: "TriLayer Systems" }]
      : [{ value: "kggdev" as const, label: "KGGDev" }];
  }, [selectedBrand]);

  const activeOptions = mode === "seo" ? SEO_OPTIONS : standardOptions;
  const isSeoType = mode === "seo";

  useEffect(() => {
    if (!activeOptions.some((option) => option.value === type)) {
      setType(activeOptions[0]?.value ?? "content_idea");
    }
  }, [activeOptions, type]);

  useEffect(() => {
    if (mode === "seo") {
      setType(SEO_OPTIONS[0].value);
      return;
    }

    setType((currentType) =>
      standardOptions.some((option) => option.value === currentType)
        ? currentType
        : (standardOptions[0]?.value ?? "content_idea"),
    );
  }, [mode, standardOptions]);

  useEffect(() => {
    if (seoWebsiteOptions[0]) {
      setTargetWebsite(seoWebsiteOptions[0].value);
    }
  }, [seoWebsiteOptions]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/generations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          brandId,
          type,
          topic,
          keywordsPrimary: isSeoType ? keywordsPrimary : undefined,
          keywordsSecondary: isSeoType ? keywordsSecondary : undefined,
          searchIntent: isSeoType ? searchIntent : undefined,
          targetWebsite: isSeoType ? targetWebsite : undefined,
          targetUrl: isSeoType ? targetUrl : undefined,
          inputContext,
        }),
      });

      const json = (await response.json()) as GenerationResponse | { error?: string };

      if (!response.ok && response.status !== 429) {
        throw new Error(("error" in json && json.error) || "No se pudo generar el contenido.");
      }

      setResult(json as GenerationResponse);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Error inesperado.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    const text = result?.generation.outputText;

    if (!text) {
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      setError("No se pudo copiar el contenido.");
    }
  }

  return (
    <div className="split-panel">
      <section className="card">
        <div className="section-title-row">
          <div>
            <p className="hero-kicker">Studio</p>
            <h3>Generar contenido</h3>
          </div>
          <div className="inline-stat">
            <strong>{brands.length}</strong>
            <span>Marcas</span>
          </div>
        </div>

        <div className="toggle-group">
          <button
            type="button"
            className={mode === "standard" ? "toggle-button active" : "toggle-button"}
            onClick={() => setMode("standard")}
          >
            Modo estándar
          </button>
          <button
            type="button"
            className={mode === "seo" ? "toggle-button active" : "toggle-button"}
            onClick={() => setMode("seo")}
          >
            Modo SEO
          </button>
        </div>

        <form className="stack" onSubmit={handleSubmit}>
          <div className="form-grid">
            <div>
              <label className="label" htmlFor="brandId">
                Marca
              </label>
              <select
                id="brandId"
                className="select"
                value={brandId}
                onChange={(event) => setBrandId(event.target.value)}
                disabled={loadingBrands || loading}
              >
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label" htmlFor="type">
                Tipo
              </label>
              <select
                id="type"
                className="select"
                value={type}
                onChange={(event) => setType(event.target.value as GenerationType)}
                disabled={loading}
              >
                {activeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="full-width">
              <label className="label" htmlFor="topic">
                Topic
              </label>
              <input
                id="topic"
                className="input"
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                placeholder="Ejemplo: DevOps automation para empresas B2B"
                disabled={loading}
                required
              />
            </div>

            {isSeoType ? (
              <>
                <div>
                  <label className="label" htmlFor="keywordsPrimary">
                    Keyword principal
                  </label>
                  <input
                    id="keywordsPrimary"
                    className="input"
                    value={keywordsPrimary}
                    onChange={(event) => setKeywordsPrimary(event.target.value)}
                    placeholder="Ejemplo: DevOps services"
                    disabled={loading}
                    required={isSeoType}
                  />
                </div>

                <div>
                  <label className="label" htmlFor="searchIntent">
                    Search intent
                  </label>
                  <select
                    id="searchIntent"
                    className="select"
                    value={searchIntent}
                    onChange={(event) => setSearchIntent(event.target.value as SearchIntent)}
                    disabled={loading}
                  >
                    {SEARCH_INTENT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="full-width">
                  <label className="label" htmlFor="keywordsSecondary">
                    Keywords secundarias
                  </label>
                  <input
                    id="keywordsSecondary"
                    className="input"
                    value={keywordsSecondary}
                    onChange={(event) => setKeywordsSecondary(event.target.value)}
                    placeholder="Ejemplo: cloud automation, infrastructure as code, security hardening"
                    disabled={loading}
                  />
                </div>

                <div>
                  <label className="label" htmlFor="targetWebsite">
                    Sitio objetivo
                  </label>
                  <select
                    id="targetWebsite"
                    className="select"
                    value={targetWebsite}
                    onChange={(event) => setTargetWebsite(event.target.value as TargetWebsite)}
                    disabled={loading}
                  >
                    {seoWebsiteOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label" htmlFor="targetUrl">
                    URL objetivo
                  </label>
                  <input
                    id="targetUrl"
                    className="input"
                    value={targetUrl}
                    onChange={(event) => setTargetUrl(event.target.value)}
                    placeholder="Opcional"
                    disabled={loading}
                  />
                </div>
              </>
            ) : null}

            <div className="full-width">
              <label className="label" htmlFor="inputContext">
                Input context
              </label>
              <textarea
                id="inputContext"
                className="textarea"
                value={inputContext}
                onChange={(event) => setInputContext(event.target.value)}
                placeholder="Agrega contexto adicional para orientar mejor la generacion."
                disabled={loading}
              />
            </div>
          </div>

          <div className="button-row">
            <button
              className={loading ? "button button-loading" : "button"}
              type="submit"
              disabled={loading || loadingBrands || !brandId}
            >
              {loading ? "Generando contenido..." : "Generar contenido"}
            </button>
            <span className="button-hint">
              {isSeoType
                ? "La generacion SEO usa keywords, intencion y sitio objetivo."
                : "La respuesta se guarda automaticamente en el historial."}
            </span>
          </div>
        </form>

        {error ? <div className="empty-state">{error}</div> : null}
      </section>

      <section className="card result-panel">
        <div className="section-title-row">
          <div>
            <p className="hero-kicker">Output</p>
            <h3>Resultado</h3>
          </div>
          <div className="inline-stat">
            <strong>{result?.blocked ? "Bloqueado" : "Listo"}</strong>
            <span>Estado</span>
          </div>
        </div>

        <div className="stack muted">
          <p>Ideas usan <span className="mono">gpt-5.4-nano</span>.</p>
          <p>LinkedIn y SEO usan <span className="mono">gpt-5.4-mini</span>.</p>
          <p>Si no hay API key valida, el sistema entra automaticamente en modo mock.</p>
        </div>

        {!result ? (
          <div className="empty-state">Aqui aparecera el contenido generado.</div>
        ) : (
          <div className="stack">
            {result.blocked ? (
              <div className="empty-state">
                {result.message ?? "La generacion fue bloqueada por presupuesto."}
              </div>
            ) : null}

            <div className="result-meta">
              <span className={result.blocked ? "status-pill blocked" : "status-pill ok"}>
                {result.blocked ? "Bloqueado" : "Completado"}
              </span>
              <span className="meta-pill">Tipo: {result.generation.type}</span>
              <span className="meta-pill">Provider: {result.provider ?? result.usageLog?.provider ?? "N/A"}</span>
              <span className="meta-pill">Modelo: {result.generation.model ?? "N/A"}</span>
              <span className="meta-pill">
                Costo: ${(result.generation.actualCostUsd ?? result.generation.estimatedCostUsd ?? 0).toFixed(4)}
              </span>
            </div>

            {result.generation.targetWebsite || result.generation.keywordsPrimary ? (
              <div className="result-meta">
                {result.generation.targetWebsite ? (
                  <span className="meta-pill">Sitio: {result.generation.targetWebsite}</span>
                ) : null}
                {result.generation.keywordsPrimary ? (
                  <span className="meta-pill">Keyword principal: {result.generation.keywordsPrimary}</span>
                ) : null}
                {result.generation.keywordsSecondary ? (
                  <span className="meta-pill">Keywords secundarias: {result.generation.keywordsSecondary}</span>
                ) : null}
              </div>
            ) : null}

            {result.budget ? (
              <div className="result-meta">
                <span className="meta-pill">Gasto actual: ${result.budget.spentUsd.toFixed(4)}</span>
                <span className="meta-pill">Limite: ${result.budget.limitUsd.toFixed(2)}</span>
              </div>
            ) : null}

            {!result.blocked ? (
              <div className="button-row">
                <button className="ghost-button" type="button" onClick={handleCopy}>
                  {copied ? "Copiado" : "Copiar contenido"}
                </button>
                <span className="button-hint">
                  Listo para usar como base editorial, SEO o landing copy.
                </span>
              </div>
            ) : null}

            <div className="content-frame">
              <div className="content-output">{result.generation.outputText || "Sin contenido generado."}</div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
