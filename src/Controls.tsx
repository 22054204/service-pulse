import { useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  Layers,
  RotateCcw,
  Search,
  X,
  Check,
} from "lucide-react";
import type { Dashboard } from "../server/metrics";
import { dateLabel } from "./Charts";

export type Filters = { from?: string; to?: string; service?: string };
type Props = { data: Dashboard; apply: (filters: Filters) => void };

export function Controls({ data, apply }: Props) {
  const { service, from, to, meta } = data;
  const [query, setQuery] = useState("");
  const [start, setStart] = useState(from),
    [end, setEnd] = useState(to);
  const picker = useRef<HTMLDetailsElement>(null),
    calendar = useRef<HTMLDialogElement>(null);
  const matches = meta.services.filter((s) =>
    s.includes(query.trim().toLowerCase()),
  );
  function select(name?: string) {
    picker.current!.open = false;
    setQuery("");
    apply({ from, to, service: name });
  }
  function since(days: number) {
    const date = new Date(meta.to);
    date.setUTCDate(date.getUTCDate() - days + 1);
    return date.toISOString().slice(0, 10);
  }
  const full = from === meta.from && to === meta.to;
  const preset = (days: number) => to === meta.to && from === since(days);
  return (
    <div className="controls">
      <details
        ref={picker}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget))
            e.currentTarget.open = false;
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") picker.current!.open = false;
        }}
        onToggle={(e) => {
          if (e.currentTarget.open) {
            setQuery("");
            picker.current?.querySelector("input")?.focus();
          }
        }}
      >
        <summary>
          <Layers size={16} />
          {service ?? "All services"}
          <ChevronDown size={15} />
        </summary>
        <div className="menu card">
          <label>
            <Search size={16} />
            <input
              type="search"
              aria-label="Search services"
              placeholder="Search services"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches.length === 1)
                  select(matches[0]);
              }}
            />
          </label>
          <button onClick={() => select()}>
            All services {!service && <Check size={15} />}
          </button>
          {matches.map((name) => (
            <button key={name} onClick={() => select(name)}>
              {name}
              {name === service && <Check size={15} />}
            </button>
          ))}
          {!matches.length && <p>No matching services</p>}
        </div>
      </details>
      <div className="period">
        {[7, 14].map((n) => (
          <button
            disabled={since(n) < meta.from}
            aria-pressed={preset(n)}
            key={n}
            onClick={() => apply({ service, from: since(n), to: meta.to })}
          >
            Last {n} days
          </button>
        ))}
        <button aria-pressed={full} onClick={() => apply({ service })}>
          Full period
        </button>
      </div>
      <button
        className="custom"
        aria-label="Custom date range"
        aria-pressed={!full && !preset(7) && !preset(14)}
        onClick={() => {
          setStart(from);
          setEnd(to);
          calendar.current?.showModal();
        }}
      >
        <CalendarDays size={16} />
        {dateLabel(from)} – {dateLabel(to)}, {to.slice(0, 4)}
        <ChevronDown size={14} />
      </button>
      <button
        className="reset"
        title="Reset filters"
        aria-label="Reset filters"
        onClick={() => apply({})}
      >
        <RotateCcw size={16} />
      </button>
      <dialog ref={calendar} aria-label="Custom date range">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            calendar.current?.close();
            apply({ from: start, to: end, service });
          }}
        >
          <div className="row">
            <h2>Custom date range</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => calendar.current?.close()}
            >
              <X size={18} />
            </button>
          </div>
          <label>
            Start date
            <input
              required
              type="date"
              min={meta.from}
              max={meta.to}
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            End date
            <input
              required
              type="date"
              min={start || meta.from}
              max={meta.to}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          {start > end && <p>End date must follow or match the start date.</p>}
          <button className="primary" disabled={start > end}>
            Apply range
          </button>
        </form>
      </dialog>
    </div>
  );
}
