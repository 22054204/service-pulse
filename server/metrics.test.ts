import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { prepare, shift } from "./data";
import { dashboard, summarize, compare } from "./metrics";
import { createApp } from "./api";

const row = {
  date: "2026-10-01",
  service: "a",
  region: "east",
  requests: 100,
  errors: 2,
  cost_usd: 1.15,
  p95_ms: 80,
};
const data = prepare(
  JSON.parse(readFileSync("data/service-usage.json", "utf8")),
);
test("normalizes names, deduplicates within a region and retains distinct regions", () => {
  const d = prepare([row, row, { ...row, service: " A ", region: "west" }]);
  assert.deepEqual(d.meta.services, ["a"]);
  assert.equal(summarize(d.rows).requests, 200);
});
test("canonical conflict wins regardless of order, unresolved conflicts are withheld", () => {
  const variant = { ...row, service: "A", requests: 400 };
  for (const pair of [
    [row, variant],
    [variant, row],
  ])
    assert.equal(prepare(pair).rows[0].requests, 100);
  assert.equal(prepare([row, { ...row, errors: 1 }]).rows.length, 0);
});
test("negative spend and absent latency do not erase requests", () => {
  const summary = summarize(
    prepare([{ ...row, cost_usd: -5, p95_ms: null }]).rows,
  );
  assert.equal(summary.cost, null);
  assert.equal(summary.latency, null);
  assert.equal(summary.requests, 100);
});
test("weights by matched traffic only and keeps valid zeroes", () => {
  const d = prepare([
    row,
    { ...row, service: "b", requests: 900, errors: 0 },
    { ...row, service: "c", errors: undefined },
    { ...row, service: "d", errors: 101 },
  ]);
  assert.equal(summarize(d.rows).rate, 0.2);
  assert.equal(summarize(d.rows).requests, 1200);
  const zero = summarize(
    prepare([{ ...row, requests: 0, errors: 0, cost_usd: 0 }]).rows,
  );
  assert.equal(zero.rate, null);
  assert.equal(zero.cost, 0);
});
test("calendar gaps are null and filtering includes both bounds", () => {
  const d = prepare([row, { ...row, service: "b", date: "2026-10-03" }]);
  const view = dashboard(d, row.date, "2026-10-02", "a");
  assert.deepEqual(
    view.daily.map((d) => d.requests),
    [100, null],
  );
  assert.equal(view.issues.length, 1);
});
test("both trends use calendar weeks and need five valid days per metric", () => {
  const d = prepare(
    Array.from({ length: 14 }, (_, i) => ({
      ...row,
      date: shift(row.date, i),
      errors: i < 7 ? 2 : 3,
      p95_ms: i < 7 ? 80 : 100,
    })),
  );
  const trend = compare(d.rows, d.meta.to);
  assert.equal(trend.errorChange, 1);
  assert.equal(trend.latencyChange, 25);
  assert.ok(trend.errorAlert && trend.latencyAlert);
  assert.equal(compare(d.rows.slice(3), d.meta.to).status, "Limited data");
});
test("source totals agree with independent audit", () => {
  const view = dashboard(data, data.meta.from, data.meta.to);
  assert.equal(view.count, 239);
  assert.equal(view.summary.requests, 44229319);
  assert.equal(view.summary.errors, 167518);
  assert.equal(view.summary.cost, 16713.25);
  assert.deepEqual(
    view.services
      .filter((s) => s.trend.status === "Degrading")
      .map((s) => s.name),
    ["search"],
  );
});
test("HTTP API validates filters and returns contextual trends for a single day", async (t) => {
  const server = createApp(data).listen(0, "127.0.0.1");
  t.after(() => {
    server.close();
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const get = (path: string) =>
    fetch("http://127.0.0.1:" + address.port + "/api/" + path);
  assert.equal((await (await get("services")).json()).services.length, 8);
  for (const query of [
    "service=unknown",
    "from=2026-02-30",
    "from=2026-10-12&to=2026-10-11",
    "service=search&service=ledger",
    "other=1",
    "to=2026-10-31",
  ])
    assert.equal((await get("usage?" + query)).status, 400);
  const view = await (await get("usage?service=search&from=2026-10-30")).json();
  assert.equal(view.summary.errors, 9911);
  assert.equal(view.services[0].trend.status, "Degrading");
  assert.equal((await get("unknown")).status, 404);
});
