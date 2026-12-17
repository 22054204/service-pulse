import { calendar, shift, type Dataset, type Reading } from "./data";

function sum(values: (number | null)[]) {
  const valid = values.filter((n) => n !== null);
  return valid.length ? valid.reduce((a, b) => a + b, 0) : null;
}
export function summarize(rows: Reading[]) {
  const paired = rows.filter((r) => r.requests !== null && r.errors !== null);
  const denominator = sum(paired.map((r) => r.requests));
  const errors = sum(paired.map((r) => r.errors));
  const cents = sum(rows.map((r) => r.cents));
  const latencies = rows.map((r) => r.latency).filter((n) => n !== null);
  return {
    requests: sum(rows.map((r) => r.requests)),
    errors,
    denominator,
    rate: denominator && errors !== null ? (100 * errors) / denominator : null,
    cost: cents === null ? null : cents / 100,
    latency: latencies.length ? sum(latencies)! / latencies.length : null,
    costCount: rows.filter((r) => r.cents !== null).length,
  };
}

function week(rows: Reading[], end: string) {
  const readings = rows.filter(
    (r) => r.date >= shift(end, -6) && r.date <= end,
  );
  const days = (test: (r: Reading) => boolean) =>
    new Set(readings.filter(test).map((r) => r.date)).size;
  const { rate, latency } = summarize(readings);
  return {
    rate:
      days((r) => r.requests !== null && r.requests > 0 && r.errors !== null) >=
      5
        ? rate
        : null,
    latency: days((r) => r.latency !== null) >= 5 ? latency : null,
  };
}
export function compare(rows: Reading[], end: string) {
  const previous = week(rows, shift(end, -7)),
    current = week(rows, end);
  const errorChange =
    previous.rate !== null && current.rate !== null
      ? current.rate - previous.rate
      : null;
  const latencyChange =
    previous.latency && current.latency !== null
      ? 100 * (current.latency / previous.latency - 1)
      : null;
  const errorAlert = errorChange !== null && errorChange >= 0.5;
  const latencyAlert = latencyChange !== null && latencyChange >= 25;
  const status =
    errorAlert || latencyAlert
      ? "Degrading"
      : errorChange === null || latencyChange === null
        ? "Limited data"
        : "Stable";
  return {
    previous,
    current,
    errorChange,
    latencyChange,
    errorAlert,
    latencyAlert,
    status,
  };
}

export function dashboard(
  data: Dataset,
  from: string,
  to: string,
  service?: string,
) {
  const selected = data.rows.filter((r) => !service || r.service === service);
  const rows = selected.filter((r) => r.date >= from && r.date <= to);
  const dates = calendar(from, to);
  const names = service ? [service] : data.meta.services;
  return {
    meta: data.meta,
    from,
    to,
    service,
    summary: summarize(rows),
    expected: dates.length * names.length,
    daily: dates.map((date) => {
      const day = rows.filter((r) => r.date === date);
      return {
        date,
        ...summarize(day),
        count: day.length,
      };
    }),
    services: names.map((name) => ({
      name,
      ...summarize(rows.filter((r) => r.service === name)),
      trend: compare(
        selected.filter((r) => r.service === name),
        to,
      ),
    })),
    windows: [shift(to, -13), shift(to, -7), shift(to, -6), to],
    issues: data.issues
      .filter(
        (i) =>
          (!service || i.service === service) && i.date >= from && i.date <= to,
      )
      .sort((a, b) => a.date.localeCompare(b.date)),
    count: rows.length,
  };
}
export type Dashboard = ReturnType<typeof dashboard>;
