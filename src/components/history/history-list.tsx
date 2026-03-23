"use client";

import { useEffect, useState } from "react";

type HistoryResponse = {
  data: Array<{
    id: string;
    status: string;
    type: string;
    topic: string;
    keywordsPrimary: string | null;
    keywordsSecondary: string | null;
    searchIntent: string | null;
    targetWebsite: string | null;
    targetUrl: string | null;
    outputText: string | null;
    model: string | null;
    actualCostUsd: number | null;
    estimatedCostUsd: number | null;
    createdAt: string;
    brand: {
      name: string;
      slug: string;
      type: string;
    };
  }>;
};

function isSeoItem(type: string) {
  return type === "seo_post" || type === "seo_article" || type === "landing_copy";
}

function getStatusClass(status: string) {
  if (status === "blocked") {
    return "status-pill blocked";
  }

  if (status === "error") {
    return "status-pill warning";
  }

  return "status-pill ok";
}

function getStatusLabel(status: string) {
  if (status === "blocked") {
    return "Bloqueado";
  }

  if (status === "error") {
    return "Error";
  }

  return "Completado";
}

export function HistoryList() {
  const [items, setItems] = useState<HistoryResponse["data"]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadHistory() {
      try {
        setLoading(true);
        const response = await fetch("/api/generations", { cache: "no-store" });
        const json = (await response.json()) as HistoryResponse | { error?: string };

        if (!response.ok || !("data" in json)) {
          throw new Error(("error" in json && json.error) || "No se pudo cargar el historial.");
        }

        if (!cancelled) {
          setItems(json.data);
        }
      } catch (fetchError) {
        if (!cancelled) {
          setError(fetchError instanceof Error ? fetchError.message : "Error inesperado.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadHistory();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <div className="empty-state">Cargando historial...</div>;
  }

  if (error) {
    return <div className="empty-state">{error}</div>;
  }

  if (items.length === 0) {
    return <div className="empty-state">Todavia no hay generaciones guardadas.</div>;
  }

  return (
    <div className="list">
      {items.map((item) => (
        <article key={item.id} className="card history-card">
          <div className="stack">
            <div className="history-top">
              <div className="stack history-tight">
                <h3 className="history-title">{item.brand.name}</h3>
              <div className="history-tag-row">
                <span className="meta-pill">{item.type}</span>
                <span className="meta-pill">{new Date(item.createdAt).toLocaleString("es-CR")}</span>
                <span className={getStatusClass(item.status)}>{getStatusLabel(item.status)}</span>
              </div>
              </div>

              <div className="history-tag-row">
                <span className="meta-pill">Modelo: {item.model ?? "N/A"}</span>
                <span className="meta-pill">
                  Costo: ${(item.actualCostUsd ?? item.estimatedCostUsd ?? 0).toFixed(4)}
                </span>
              </div>
            </div>

            {isSeoItem(item.type) ? (
              <div className="history-tag-row">
                {item.targetWebsite ? <span className="meta-pill">Sitio: {item.targetWebsite}</span> : null}
                {item.searchIntent ? <span className="meta-pill">Intent: {item.searchIntent}</span> : null}
                {item.keywordsPrimary ? (
                  <span className="meta-pill">Keyword principal: {item.keywordsPrimary}</span>
                ) : null}
              </div>
            ) : null}

            <div className="history-divider" />

            <div>
              <h4>Tema</h4>
              <p className="muted no-margin">{item.topic}</p>
            </div>

            {isSeoItem(item.type) ? (
              <div className="stack history-tight">
                {item.keywordsSecondary ? (
                  <div>
                    <h4>Keywords secundarias</h4>
                    <p className="muted no-margin">{item.keywordsSecondary}</p>
                  </div>
                ) : null}
                {item.targetUrl ? (
                  <div>
                    <h4>URL objetivo</h4>
                    <p className="muted no-margin">{item.targetUrl}</p>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div>
              <h4>Contenido generado</h4>
              <div className="content-frame">
                <div className="content-output">{item.outputText || "Sin contenido disponible."}</div>
              </div>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
