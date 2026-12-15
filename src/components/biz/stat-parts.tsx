import type { ReactNode } from "react";

/** KPI kartochkalari to'ri (server komponentlarida ham ishlaydi). */
export function StatGrid({ children }: { children: ReactNode }) {
  return (
    <dl className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {children}
    </dl>
  );
}

export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="bg-surface border-border flex flex-col gap-1 rounded-xl border p-4">
      <dt className="text-muted text-sm">{label}</dt>
      <dd className="text-2xl font-bold tracking-tight">{value}</dd>
      {hint ? <dd className="text-muted text-xs">{hint}</dd> : null}
    </div>
  );
}

/** Panel: sarlavhali oq kartochka. */
export function Panel({
  title,
  id,
  children,
  className = "",
}: {
  title: string;
  id: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`bg-surface border-border flex flex-col gap-4 rounded-xl border p-5 ${className}`}
    >
      <h2 id={id} className="text-base font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * Gorizontal chiziqlar ro'yxati. Ma'no raqamlar matnida (rangga tayanmaydi), chiziq faqat
 * ko'rgazma, shuning uchun `aria-hidden`.
 */
export function BarList({
  rows,
  empty,
}: {
  rows: { label: string; value: number; text: string; sub?: string }[];
  empty: string;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  if (rows.length === 0) return <p className="text-muted text-sm">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.label} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium">{row.label}</span>
            <span className="text-muted text-right">
              {row.text}
              {row.sub ? <span className="ml-2 text-xs">{row.sub}</span> : null}
            </span>
          </div>
          <div
            aria-hidden="true"
            className="bg-surface-2 h-2 overflow-hidden rounded-full"
          >
            <div
              className="bg-accent h-full rounded-full"
              style={{
                width: `${Math.max(row.value > 0 ? 3 : 0, (row.value / max) * 100)}%`,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Vertikal ustunlar (oylik dinamika): har ustun ostida yorlig'i va qiymati matnda. */
export function ColumnChart({
  columns,
  label,
}: {
  columns: { key: string; label: string; value: number; text: string }[];
  label: string;
}) {
  const max = Math.max(...columns.map((c) => c.value), 1);
  return (
    <ol
      aria-label={label}
      className="grid items-end gap-3"
      style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
    >
      {columns.map((column) => (
        <li key={column.key} className="flex flex-col items-center gap-1.5">
          <span className="text-xs font-medium">{column.text}</span>
          <div className="flex h-36 w-full items-end">
            <div
              aria-hidden="true"
              className="bg-accent w-full rounded-t-md"
              style={{
                height: `${Math.max(column.value > 0 ? 3 : 0, (column.value / max) * 100)}%`,
              }}
            />
          </div>
          <span className="text-muted text-xs">{column.label}</span>
        </li>
      ))}
    </ol>
  );
}
