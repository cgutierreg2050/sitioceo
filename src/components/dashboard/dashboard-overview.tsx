"use client";

import { useEffect, useState } from "react";

type UsageResponse = {
  data: {
    budget: {
      limitUsd: number;
      spentUsd: number;
      remainingUsd: number;
      percentUsed: number;
      warning: boolean;
      blocked: boolean;
    };
    totalRequests: number;
    seoGenerations: number;
    seoByWebsite: Array<{
      website: string;
      count: number;
    }>;
    seoByType: Array<{
      type: string;
      count: number;
    }>;
    byBrand: Array<{
      brandId: string;
      brandName: string;
      requests: number;
      spentUsd: number;
    }>;
    recentLogs: Array<{
      id: string;
      provider: string;
      model: string;
      requestType: string;
      actualCostUsd: number | null;
      estimatedCostUsd: number | null;
      createdAt: string;
      brand?: {
        name: string;
      } | null;
    }>;
  };
};

function getBudgetStatusClass(warning: boolean, blocked: boolean) {
  if (blocked) {
    return "status-pill blocked";
  }

  if (warning) {
    return "status-pill warning";
  }

  return "status-pill ok";
}

function getBudgetStatusText(warning: boolean, blocked: boolean) {
  if (blocked) {
    return "Bloqueado";
  }

  if (warning) {
    return "Warning 80%";
  }

  return "Disponible";
}

export function DashboardOverview() {
  const [data, setData] = useState<UsageResponse["data"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadUsage() {
      try {
        setLoading(true);
        const response = await fetch("/api/usage", { cache: "no-store" });
        const json = (await response.json()) as UsageResponse | { error?: string };

        if (!response.ok || !("data" in json)) {
          throw new Error(("error" in json && json.error) || "No se pudo cargar el dashboard.");
        }

        if (!cancelled) {
          setData(json.data);
          setError(null);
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

    void loadUsage();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <div className="empty-state">Cargando consumo mensual...</div>;
  }

  if (error || !data) {
    return <div className="empty-state">{error ?? "No hay datos del dashboard."}</div>;
  }

  return (
    <div className="stack">
      <div className="card-grid">
        <section className="card metric-card">
          <p className="hero-kicker">Budget</p>
          <h3>Limite mensual</h3>
          <p className="metric-value">${data.budget.limitUsd.toFixed(2)}</p>
          <p className="metric-label">Presupuesto global para generacion y consumo de API.</p>
        </section>

        <section className="card metric-card">
          <p className="hero-kicker">Spend</p>
          <h3>Gasto actual</h3>
          <p className="metric-value">${data.budget.spentUsd.toFixed(4)}</p>
          <p className="metric-label">{data.budget.percentUsed}% consumido del presupuesto mensual.</p>
        </section>

        <section className="card metric-card">
          <p className="hero-kicker">SEO</p>
          <h3>Generaciones SEO</h3>
          <p className="metric-value">{data.seoGenerations}</p>
          <p className="metric-label">SEO post, SEO article y landing copy generados este mes.</p>
        </section>
      </div>

      <div className="card-grid">
        <section className="card wide-card">
          <div className="section-title-row">
            <div>
              <p className="hero-kicker">Allocation</p>
              <h3>Consumo por marca</h3>
            </div>
            <div className="inline-stat">
              <strong>{data.byBrand.length}</strong>
              <span>Marcas activas</span>
            </div>
          </div>
          {data.byBrand.length === 0 ? (
            <div className="empty-state">Todavia no hay consumo registrado.</div>
          ) : (
            <div className="list">
              {data.byBrand.map((brand) => (
                <article key={brand.brandId} className="list-item">
                  <strong className="history-title">{brand.brandName}</strong>
                  <p className="muted no-margin">Distribucion de gasto y volumen de requests por marca.</p>
                  <div className="meta-row">
                    <span>Requests: {brand.requests}</span>
                    <span>Gasto: ${brand.spentUsd.toFixed(4)}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="card narrow-card">
          <div className="section-title-row">
            <div>
              <p className="hero-kicker">Status</p>
              <h3>Estado del presupuesto</h3>
            </div>
            <div className="inline-stat">
              <strong>${data.budget.remainingUsd.toFixed(4)}</strong>
              <span>Disponible</span>
            </div>
          </div>

          <div className="stack">
            <span className={getBudgetStatusClass(data.budget.warning, data.budget.blocked)}>
              {getBudgetStatusText(data.budget.warning, data.budget.blocked)}
            </span>
            <div className="meta-row">
              <span>Total de requests: {data.totalRequests}</span>
              <span>Restante: ${data.budget.remainingUsd.toFixed(4)}</span>
            </div>
          </div>
        </section>
      </div>

      <div className="card-grid">
        <section className="card wide-card">
          <div className="section-title-row">
            <div>
          <p className="hero-kicker">SEO performance</p>
              <h3>SEO por sitio</h3>
            </div>
            <div className="inline-stat">
              <strong>{data.seoByWebsite.length}</strong>
              <span>Sitios activos</span>
            </div>
          </div>

          {data.seoByWebsite.length === 0 ? (
            <div className="empty-state">Todavia no hay generaciones SEO registradas.</div>
          ) : (
            <div className="list">
              {data.seoByWebsite.map((entry) => (
                <article key={entry.website} className="list-item">
                  <strong>{entry.website}</strong>
                  <div className="meta-row">
                    <span>Generaciones: {entry.count}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="card narrow-card">
          <div className="section-title-row">
            <div>
              <p className="hero-kicker">SEO mix</p>
              <h3>SEO por tipo</h3>
            </div>
            <div className="inline-stat">
              <strong>{data.seoByType.length}</strong>
              <span>Tipos activos</span>
            </div>
          </div>

          {data.seoByType.length === 0 ? (
            <div className="empty-state">No hay tipos SEO generados todavia.</div>
          ) : (
            <div className="list">
              {data.seoByType.map((entry) => (
                <article key={entry.type} className="list-item">
                  <strong>{entry.type}</strong>
                  <div className="meta-row">
                    <span>Generaciones: {entry.count}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <div className="section-title-row">
          <div>
            <p className="hero-kicker">Realtime</p>
            <h3>Actividad reciente</h3>
          </div>
          <div className="inline-stat">
            <strong>{data.recentLogs.length}</strong>
            <span>Logs visibles</span>
          </div>
        </div>

        {data.recentLogs.length === 0 ? (
          <div className="empty-state">No hay llamadas registradas todavia.</div>
        ) : (
          <div className="list">
            {data.recentLogs.slice(0, 6).map((log) => (
              <article key={log.id} className="list-item">
                <strong>{log.brand?.name ?? "Sin marca"}</strong>
                <div className="history-tag-row">
                  <span className="meta-pill">{log.requestType}</span>
                  <span className="meta-pill">{log.provider}</span>
                </div>
                <div className="meta-row">
                  <span>{log.model}</span>
                  <span>${(log.actualCostUsd ?? log.estimatedCostUsd ?? 0).toFixed(4)}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
