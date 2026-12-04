import type React from "react";
import type { ReactNode } from "react";

/**
 * Generic, reusable data table for admin list pages (vendors now; customers,
 * bookings, coupons, payments later). Column config drives rendering; cells
 * return ReactNode so callers compose badges/links/money freely.
 *
 * Below `md` each row renders as a stacked card instead of a cut-off table:
 * the first column (or the one marked `mobile: "title"`) becomes the card
 * title, the rest render as label/value pairs, and action columns (key
 * `action(s)`/`go`, header "Actions", or `mobile: "actions"`) sit at the
 * bottom. Desktop keeps the table (horizontal scroll if it is still wider).
 */
export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Extra classes for the body cell (e.g. alignment, width). */
  className?: string;
  /** Extra classes for the header cell. */
  headerClassName?: string;
  /**
   * Role in the stacked mobile card. Defaults: first column = title, action
   * columns = actions, everything else = labelled field.
   */
  mobile?: "title" | "field" | "actions" | "hidden";
}

type MobileRole = NonNullable<Column<unknown>["mobile"]>;

function mobileRoles<T>(columns: Column<T>[]): MobileRole[] {
  const explicitTitle = columns.some((c) => c.mobile === "title");
  return columns.map((c, i) => {
    if (c.mobile) return c.mobile;
    if (c.key === "go") return "hidden";
    if (
      /^actions?$/i.test(c.key) ||
      c.header.trim().toLowerCase() === "actions"
    )
      return "actions";
    if (!explicitTitle && i === 0) return "title";
    return "field";
  });
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  /** Shown in place of the table body when there are no rows. */
  empty?: ReactNode;
  /** Min table width before horizontal scroll kicks in. */
  minWidthClass?: string;
  /** Drop the card chrome (border/bg/shadow) when nested inside a WidgetCard. */
  bare?: boolean;
}

export default function DataTable<T>({
  columns,
  rows,
  getRowKey,
  onRowClick,
  empty,
  minWidthClass = "min-w-[760px]",
  bare = false,
}: DataTableProps<T>) {
  if (rows.length === 0 && empty) {
    return <>{empty}</>;
  }

  const wrapperClass = bare
    ? "hidden overflow-x-auto md:block"
    : "hidden overflow-x-auto rounded-2xl border border-cream-3 bg-white shadow-sm md:block";

  const roles = mobileRoles(columns);
  const clickProps = (row: T) =>
    onRowClick
      ? {
          onClick: () => onRowClick(row),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onRowClick(row);
            }
          },
          tabIndex: 0,
          role: "button" as const,
        }
      : {};

  return (
    <>
    {/* Mobile: one stacked card per row. */}
    <ul className="space-y-3 md:hidden">
      {rows.map((row) => {
        const title = columns.filter((_, i) => roles[i] === "title");
        const fields = columns.filter((_, i) => roles[i] === "field");
        const actions = columns.filter((_, i) => roles[i] === "actions");
        return (
          <li
            key={getRowKey(row)}
            {...clickProps(row)}
            className={
              "rounded-2xl border border-cream-3 bg-white p-4 shadow-sm " +
              (onRowClick
                ? "cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-maroon"
                : "")
            }
          >
            {title.map((c) => (
              <div key={c.key} className="min-w-0 text-sm font-semibold text-ink">
                {c.cell(row)}
              </div>
            ))}
            {fields.length > 0 && (
              <dl className={"grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm" + (title.length ? " mt-3" : "")}>
                {fields.map((c) => (
                  <div key={c.key} className="contents">
                    <dt className="pt-0.5 text-[11px] font-semibold uppercase tracking-wide text-ink-soft/70">
                      {c.header || "\u2014"}
                    </dt>
                    <dd className="min-w-0 break-words text-right">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            )}
            {actions.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-cream-3 pt-3">
                {actions.map((c) => (
                  <div key={c.key}>{c.cell(row)}</div>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ul>
    <div className={wrapperClass}>
      <table className={"w-full border-collapse text-left " + minWidthClass}>
        <thead>
          <tr className="border-b border-cream-3 bg-cream-2">
            {columns.map((c) => (
              <th
                key={c.key}
                className={
                  "px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-soft " +
                  (c.headerClassName ?? "")
                }
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-cream-3">
          {rows.map((row) => (
            <tr
              key={getRowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={
                onRowClick
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onRowClick(row);
                      }
                    }
                  : undefined
              }
              tabIndex={onRowClick ? 0 : undefined}
              role={onRowClick ? "button" : undefined}
              className={
                "transition-colors " +
                (onRowClick
                  ? "cursor-pointer hover:bg-cream-2/50 focus:outline-none focus-visible:bg-cream-2"
                  : "")
              }
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={"px-4 py-3 align-middle text-sm " + (c.className ?? "")}
                >
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
