# ServicePulse

A morning dashboard for an operations lead managing eight services. Start with the weekly warning, select **Inspect service** to isolate the affected traffic, then check **Data quality** before drawing conclusions from a dip.

![ServicePulse showing the October search regression, daily volume, error rates and service health](docs/dashboard.png)

## Run locally

Use Node.js 22.12+ (or a newer supported major) with npm. From the repository root in Bash, Command Prompt or PowerShell 7, run

```sh
npm ci && npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) when the server prints the URL. The command builds the UI and serves it alongside the API in one process. On Windows PowerShell 5, run the two commands on separate lines. No database, API keys or external services are needed at runtime.

| Command | Check |
| --- | --- |
| `npm test` | Cleaning, aggregation, calendar gaps, comparisons, source totals and HTTP behavior |
| `npm run check` | Strict TypeScript checks for client and server |
| `npm run build` | Vite production build |

## How it works

Express loads the unchanged [JSON](data/service-usage.json) once. [Data preparation](server/data.ts) separates usable readings from quality notes. [Metrics](server/metrics.ts) calculates the whole filtered view in memory. React renders the cards, Recharts plots, sortable table and quality dialog from one response, so they use the same selection. Both sides use TypeScript.

- `GET /api/services` lists normalized names, date bounds and the rejected identifier count.
- `GET /api/usage` returns the daily series, summary, per-service totals, trend comparisons and quality notes. Optional `service`, `from` and `to` filters use canonical names and inclusive ISO dates. Unknown services, unsupported parameters and invalid ranges return HTTP 400. [Try the final week for search](http://127.0.0.1:3000/api/usage?service=search&from=2026-10-24&to=2026-10-30).

Search within the service picker. The 7- and 14-day shortcuts end on the last dataset date. Custom dates use UTC calendar days. Select a column heading to sort or a service name to drill down.

## Reading the numbers

The October 1–30, 2026 file contains 241 rows. After review, 239 of 240 expected service-days contribute traffic and 238 contribute spend. Each service has one observed region.

| Finding | Treatment |
| --- | --- |
| Oct 12 · identical payments-api rows | Count the reading once per date, normalized service and region. |
| Oct 19 · payments-api and Payments-API conflict | Trim and lowercase names. Keep the unique canonical spelling (95,398 requests) and flag the other reading (588,035) for review. This is a provisional choice. With no unique canonical candidate, withhold the conflicting group. |
| Oct 19 · web-gateway missing | Leave a gap. The extra payments reading might be mislabeled, but the file cannot establish its identity. Aggregate traffic that day is partial. |
| Oct 5 · media-resize and Oct 15 · auth-api have null P95 | Omit those measurements from latency only. |
| Oct 9 · search cost is −$130.28 | Exclude it from spend pending confirmation of a credit or correction. Preserve traffic and latency. |

Requests sum nonnegative integer counts. Error rate uses **100 × sum(errors) / sum(requests)** over matched valid pairs only. Errors cannot exceed requests. Zero traffic gives an unavailable rate. Cost sums valid nonnegative amounts in integer cents. Missing metrics stay unavailable. The latency column averages available daily P95 measurements and cannot recover a percentile across individual requests.

An independent Python pass over the source gave **44,229,319 requests**, **167,518 errors** (0.38% rounded) and **$16,713.25** in included costs. The test suite checks these totals.

## When to investigate

Compare the seven days ending on the selected end date with the prior seven, even if the baseline falls outside the displayed range. Each metric needs at least five valid days in each week, allowing two gaps. A warning fires for either of these changes.

- Weighted error rate rises by at least **0.5 percentage points**. An absolute threshold avoids large relative swings from tiny baselines.
- Mean daily P95 rises by at least **25%** from a positive baseline. A relative threshold accommodates different latency scales.

Stable means neither threshold was reached. Incomplete comparisons show limited data unless an available metric already triggered a warning. These are screening rules, not service-level objectives.

For **search**, Oct 24–30 versus Oct 17–23, the error rate rose from 0.84% to 2.70% and mean daily P95 rose from 331 ms to 1,059 ms. Changes use unrounded values. The file does not identify a cause.

**Next improvement** — add a source reconciliation view to compare conflicting rows side by side and preview how each resolution changes totals before accepting a correction.

## Codex assistance

OpenAI Codex inspected the supplied data, implemented the API and dashboard, wrote and ran tests, checked calculations independently, exercised the UI in Chrome and prepared this documentation. The conflict policy and alert thresholds are explicit assumptions for review.
