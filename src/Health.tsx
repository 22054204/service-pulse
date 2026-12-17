import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  TriangleAlert,
  ShieldCheck,
} from "lucide-react";
import type { Dashboard } from "../server/metrics";
import { dateLabel, ms, number, percent, usd } from "./Charts";
type Service = Dashboard["services"][number];
type Props = { data: Dashboard; focus: (name: string) => void };
function period(w: string[]) {
  return (
    dateLabel(w[2]) +
    " – " +
    dateLabel(w[3]) +
    " vs " +
    dateLabel(w[0]) +
    " – " +
    dateLabel(w[1])
  );
}
export function Insights({ data, focus }: Props) {
  const alerts = data.services.filter((s) => s.trend.status === "Degrading");
  const limited = data.services.some((s) => s.trend.status === "Limited data");
  if (!alerts.length)
    return (
      <div className="notice quiet">
        <ShieldCheck size={19} />
        <div>
          <b>
            {limited ? "Limited comparison data" : "No deterioration flagged"}
          </b>
          <small>
            {limited ? "Each metric needs five measured days per week. " : ""}
            {period(data.windows)}
          </small>
        </div>
      </div>
    );
  return (
    <>
      {alerts.map(({ name, trend: t }) => (
        <section className="notice" key={name}>
          <TriangleAlert size={21} />
          <div className="noticeBody">
            <div className="headline">
              <b>{name} needs attention</b>
              <small>{period(data.windows)}</small>
            </div>
            <div className="changes">
              {t.errorAlert && (
                <span>
                  Error rate{" "}
                  <b>
                    {percent(t.previous.rate)} → {percent(t.current.rate)}
                  </b>{" "}
                  (+{t.errorChange!.toFixed(2)} pp)
                </span>
              )}
              {t.latencyAlert && (
                <span>
                  Avg daily P95{" "}
                  <b>
                    {ms(t.previous.latency)} → {ms(t.current.latency)}
                  </b>{" "}
                  (+{Math.round(t.latencyChange!)}%)
                </span>
              )}
            </div>
          </div>
          {!data.service && (
            <button onClick={() => focus(name)}>
              Inspect service <ArrowUpRight size={15} />
            </button>
          )}
        </section>
      ))}
    </>
  );
}

const columns = {
  name: "Service",
  requests: "Requests",
  rate: "Error rate",
  latency: "Avg daily P95",
  cost: "Cost (USD)",
  trend: "7-day trend",
};
type Key = keyof typeof columns;
export function Health({ data, focus }: Props) {
  const [key, setKey] = useState<Key>("trend"),
    [asc, setAsc] = useState(true);
  function compare(a: Service, b: Service) {
    const x = key === "trend" ? a.trend.status : a[key],
      y = key === "trend" ? b.trend.status : b[key];
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return (asc ? 1 : -1) * (x < y ? -1 : x > y ? 1 : 0);
  }
  return (
    <section className="card table">
      <div className="row">
        <h2>
          Service health <em>{data.services.length}</em>
        </h2>
        <small>{period(data.windows)}</small>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {(Object.keys(columns) as Key[]).map((k) => {
                const Icon =
                  k !== key ? ArrowUpDown : asc ? ArrowUp : ArrowDown;
                return (
                  <th
                    key={k}
                    aria-sort={
                      k === key ? (asc ? "ascending" : "descending") : "none"
                    }
                  >
                    <button
                      onClick={() => {
                        setAsc(
                          k === key ? !asc : k === "name" || k === "trend",
                        );
                        setKey(k);
                      }}
                    >
                      {columns[k]}
                      <Icon size={13} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {[...data.services].sort(compare).map((s) => (
              <tr key={s.name}>
                <td>
                  {data.service ? (
                    s.name
                  ) : (
                    <button onClick={() => focus(s.name)}>
                      {s.name}
                      <ArrowUpRight size={14} />
                    </button>
                  )}
                </td>
                <td>{number(s.requests)}</td>
                <td>{percent(s.rate)}</td>
                <td>{ms(s.latency)}</td>
                <td>{usd(s.cost)}</td>
                <td>
                  <span className={"badge " + s.trend.status.split(" ")[0]}>
                    {s.trend.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="method">
        <summary>How are trends calculated?</summary>
        <p>
          We compare the seven days ending on the selected end date with the
          previous seven, even outside your filter. A rise of at least 0.5
          percentage points (pp) in weighted error rate or 25% in mean daily P95
          triggers a warning. Each metric needs five valid days per week. Stable
          means neither threshold was reached.
        </p>
      </details>
    </section>
  );
}
