import {
  AreaChart,
  Area,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Layers, CircleDollarSign, CircleAlert } from "lucide-react";
import type { Dashboard } from "../server/metrics";

export const number = (n: number | null) =>
  n === null ? "—" : n.toLocaleString("en-US");
export const percent = (n: number | null) =>
  n === null ? "—" : n.toFixed(2) + "%";
export const usd = (n: number | null) =>
  n === null
    ? "—"
    : n.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const ms = (n: number | null) =>
  n === null ? "—" : number(Math.round(n)) + " ms";
export const dateLabel = (d: string) =>
  new Date(d).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  });
const compact = (n: number) =>
  Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(n);
const metrics = [
  {
    key: "requests",
    label: "Total Requests",
    title: "Request volume",
    color: "#4c56df",
    format: number,
    icon: Layers,
  },
  {
    key: "rate",
    label: "Overall Error Rate",
    title: "Error rate",
    color: "#de4761",
    format: percent,
    icon: CircleAlert,
  },
  {
    key: "cost",
    label: "Total Cost",
    title: "Cost",
    color: "#008674",
    format: usd,
    icon: CircleDollarSign,
  },
] as const;

export function Charts({ data }: { data: Dashboard }) {
  const { daily, summary: s } = data;
  const notes = [
    data.count + " of " + data.expected + " service-days",
    number(s.errors) + " errors",
    s.costCount + " of " + data.expected + " costs · USD",
  ];
  return (
    <>
      <section className="cards">
        {metrics.map(({ key, label, color, format, icon: Icon }, i) => (
          <article className="card metric" key={key}>
            <div className="label">
              <Icon size={18} color={color} />
              {label}
            </div>
            <strong>{format(s[key])}</strong>
            <small>{notes[i]}</small>
            {daily.length > 1 && (
              <div className="spark" aria-hidden>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={daily} accessibilityLayer={false}>
                    <YAxis hide domain={["dataMin", "dataMax"]} />
                    <Area
                      dataKey={key}
                      type="linear"
                      stroke={color}
                      strokeWidth={1.7}
                      fill={color}
                      fillOpacity={0.07}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
export function Trends({ data }: { data: Dashboard }) {
  return (
    <section className="charts">
      {metrics.slice(0, 2).map(({ key, title, color, format }) => (
        <article className="card graph" key={key}>
          <div className="graphHeading">
            <h2>{title}</h2>
            <small>
              <i style={{ background: color }} />
              {key === "rate" ? "Daily error %" : "Daily requests"}
            </small>
          </div>
          <div className="plot">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.daily}
                margin={{ left: 0, right: 27, bottom: 0, top: 10 }}
              >
                <defs>
                  <linearGradient id={key} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.19} />
                    <stop offset="100%" stopColor={color} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="#dfe4ed"
                  strokeDasharray="3 4"
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={dateLabel}
                  tickMargin={10}
                  minTickGap={22}
                  interval="preserveStartEnd"
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tickFormatter={(n) =>
                    key === "rate" ? Number(n.toFixed(3)) + "%" : compact(n)
                  }
                  width={52}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, "auto"]}
                />
                <Tooltip
                  filterNull={false}
                  content={({ active, payload, label }) => {
                    if (!active || !label) return null;
                    const day = data.daily.find((d) => d.date === label);
                    return (
                      <div className="tip">
                        {dateLabel(String(label))}
                        <b>
                          {format(
                            payload?.[0]?.value == null
                              ? null
                              : Number(payload[0].value),
                          )}
                        </b>
                        {day && day.count < data.services.length && (
                          <small>Incomplete coverage</small>
                        )}
                      </div>
                    );
                  }}
                />
                <Area
                  dataKey={key}
                  type="linear"
                  stroke={color}
                  strokeWidth={2.5}
                  fill={"url(#" + key + ")"}
                  isAnimationActive={false}
                  dot={
                    data.daily.length <= 14 ? { r: 3, fill: "white" } : false
                  }
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>
      ))}
    </section>
  );
}
