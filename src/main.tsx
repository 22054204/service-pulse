import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Activity, Database, ClipboardCheck, X } from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { Charts, Trends, dateLabel } from "./Charts";
import { Controls, type Filters } from "./Controls";
import { Health, Insights } from "./Health";
import type { Dashboard } from "../server/metrics";

function App() {
  const [filters, apply] = useState<Filters>({});
  const [data, setData] = useState<Dashboard>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const quality = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v) params.set(k, v);
    async function load() {
      try {
        const response = await fetch("/api/usage?" + params, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!controller.signal.aborted) setData(result);
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [filters]);
  function focus(service: string) {
    apply({ ...filters, service });
  }
  const issues = (data?.issues.length ?? 0) + (data?.meta.rejected ?? 0);
  return (
    <>
      <header>
        <div className="wrap row">
          <div className="brand">
            <span>
              <Activity size={24} strokeWidth={2.5} />
            </span>
            ServicePulse
          </div>
          {data && (
            <button
              className="quality"
              onClick={() => quality.current?.showModal()}
            >
              <ClipboardCheck size={17} />
              Data quality <em>{issues}</em>
            </button>
          )}
        </div>
      </header>
      <main className="wrap" aria-busy={loading}>
        {error ? (
          <div className="card state" role="alert">
            Couldn’t load usage data.
            <button onClick={() => apply({ ...filters })}>Retry</button>
            <button onClick={() => apply({})}>Reset filters</button>
          </div>
        ) : !data ? (
          <p role="status">Loading usage…</p>
        ) : (
          <>
            <div className="heading">
              <div>
                <h1>Service overview</h1>
                <small>
                  <Database size={14} />
                  {data.service ??
                    data.meta.services.length + " services"} ·{" "}
                  {data.daily.length} {data.daily.length === 1 ? "day" : "days"}
                  {loading ? " · Updating…" : ""}
                </small>
              </div>
              <Controls data={data} apply={apply} />
            </div>
            <dialog ref={quality} aria-label="Data quality">
              <div className="row">
                <h2>Data quality</h2>
                <button
                  aria-label="Close"
                  onClick={() => quality.current?.close()}
                >
                  <X size={18} />
                </button>
              </div>
              <p>
                {data.count} of {data.expected} service-days available. Totals
                include measured values only.
              </p>
              {data.meta.rejected > 0 && (
                <p>
                  {data.meta.rejected} records with invalid identifiers excluded
                  across the file.
                </p>
              )}
              {data.issues.map((i, index) => (
                <div className="issue" key={index}>
                  <b>
                    {dateLabel(i.date)} · {i.service}
                  </b>
                  <div>{i.message}</div>
                </div>
              ))}
              {!issues && <p>No issues detected for this selection.</p>}
            </dialog>
            {data.count ? (
              <>
                <Charts data={data} />
                <Insights data={data} focus={focus} />
                <Trends data={data} />
                <Health data={data} focus={focus} />
                {issues > 0 && (
                  <button
                    className="foot"
                    onClick={() => quality.current?.showModal()}
                  >
                    <Database size={16} />
                    Partial coverage · Review {issues} data quality{" "}
                    {issues === 1 ? "note" : "notes"}
                  </button>
                )}
              </>
            ) : (
              <div className="card state">
                No readings for this selection.
                <button onClick={() => apply({})}>Reset filters</button>
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
