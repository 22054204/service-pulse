export type Raw = Record<string, unknown>;
export const shift = (day: string, offset: number) =>
  new Date(Date.parse(day) + offset * 86400000).toISOString().slice(0, 10);

export function validDay(day: unknown): day is string {
  return (
    typeof day === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    shift(day, 0) === day
  );
}

export function calendar(from: string, to: string) {
  const dates: string[] = [];
  for (let date = from; date <= to; date = shift(date, 1)) dates.push(date);
  return dates;
}
function cleanNumber(value: unknown, integer = false) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    (!integer || Number.isSafeInteger(value))
    ? value
    : null;
}
type Issue = { service: string; date: string; message: string };
export function prepare(input: Raw[]) {
  const issues: Issue[] = [];
  const groups = new Map<string, Raw[]>();
  const services = new Set<string>(),
    dates = new Set<string>();
  let rejected = 0;
  for (const row of input) {
    const { date, region } = row;
    const service =
      typeof row.service === "string" ? row.service.trim().toLowerCase() : "";
    if (
      !service ||
      !validDay(date) ||
      typeof region !== "string" ||
      !region.trim()
    ) {
      rejected++;
      continue;
    }
    services.add(service);
    dates.add(date);
    const key = JSON.stringify([date, service, region.trim()]);
    const group = groups.get(key) ?? [];
    const duplicate = group.findIndex((other) =>
      ["requests", "errors", "cost_usd", "p95_ms"].every(
        (k) => other[k] === row[k],
      ),
    );
    if (duplicate >= 0) {
      // Preserve canonical evidence even if the alias arrived first.
      if (row.service === service) group[duplicate] = row;
      issues.push({
        date,
        service,
        message: "Duplicate removed. Counted this reading once.",
      });
    } else group.push(row);
    groups.set(key, group);
  }
  const rows = [];
  for (const [key, group] of groups) {
    const [date, service, region]: string[] = JSON.parse(key);
    const flag = (message: string) => issues.push({ date, service, message });
    const canonical = group.filter((r) => r.service === service);
    const row =
      group.length === 1
        ? group[0]
        : canonical.length === 1
          ? canonical[0]
          : null;
    if (!row) {
      flag("Conflicting readings. Group excluded pending review.");
      continue;
    }
    if (group.length > 1)
      flag(
        "Conflicting readings. Kept the canonical spelling only. Verify the source.",
      );
    if (row.service !== service) flag("Service name trimmed and lowercased.");
    const requests = cleanNumber(row.requests, true);
    let errors = cleanNumber(row.errors, true);
    if (requests !== null && errors !== null && errors > requests)
      errors = null;
    const latency = cleanNumber(row.p95_ms);
    const cost = cleanNumber(row.cost_usd);
    if (requests === null)
      flag("Missing or invalid requests. Excluded from volume and error rate.");
    if (errors === null)
      flag("Missing or invalid errors. Excluded from error rate.");
    if (latency === null)
      flag("Missing or invalid P95. Omitted from latency only.");
    if (typeof row.cost_usd === "number" && row.cost_usd < 0)
      flag(
        "Negative cost. Excluded from spend until confirmed as a credit or correction.",
      );
    else if (cost === null)
      flag("Missing or invalid cost. Excluded from spend pending review.");
    rows.push({
      date,
      service,
      region,
      requests,
      errors,
      latency,
      cents: cost === null ? null : Math.round(cost * 100),
    });
  }
  const sorted = [...dates].sort();
  if (!sorted.length) throw new Error("No dated service records");
  const from = sorted[0],
    to = sorted[sorted.length - 1];
  for (const date of calendar(from, to))
    for (const service of services) {
      if (!rows.some((r) => r.date === date && r.service === service))
        issues.push({
          date,
          service,
          message: "No usable reading. Left a gap.",
        });
    }
  return {
    rows,
    issues,
    meta: { services: [...services].sort(), from, to, rejected },
  };
}
export type Dataset = ReturnType<typeof prepare>;
export type Reading = Dataset["rows"][number];
