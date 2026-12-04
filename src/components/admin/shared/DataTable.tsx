import type { KeyboardEvent, ReactNode } from "react";

/**
 * Generic, reusable data table for admin list pages (vendors now; customers,
 * bookings, coupons, payments later). Column config drives rendering; cells
 * return ReactNode so callers compose badges/links/money freely.
 *
 * From `md` up it is a real table. Below `md` the same column config renders
 * as a stack of cards (the dashboard's Pending Approvals pattern) so nothing is
 * cut off on phones: the first column is the card title, labelled columns
 * become label → value lines, and header-less columns (row actions) sit in a
 * footer. Tune per column with `mobile`.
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
   * Phone (card) placement. Default: first column → "title", header-less
   * columns → "footer", everything else → a labelled line. "hide" drops it
   * (e.g. a decorative chevron or a checkbox column).
   */
  mobile?: "title" | "footer" | "hide";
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
    ? "overflow-x-auto"
    : "overflow-x-auto rounded-2xl border border-cream-3 bg-white shadow-sm";

  const titleCols = columns.filter(
    (c, i) => c.mobile === "title" || (c.mobile === undefined && i === 0),
  );
  const footerCols = columns.filter(
    (c, i) =>
      c.mobile === "footer" || (c.mobile === undefined && i > 0 && !c.header),
  );
  const lineCols = columns.filter(
    (c) =>
      c.mobile === undefined &&
      !titleCols.includes(c) &&
      !footerCols.includes(c),
  );

  const activate = (row: T) => (onRowClick ? () => onRowClick(row) : undefined);
  const activateKey = (row: T) =>
    onRowClick
      ? (e: KeyboardEvent<HTMLElement>) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onRowClick(row);
          }
        }
      : undefined;

  return (
    <>
      {/* Phone: one card per row. */}
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li
            key={getRowKey(row)}
            onClick={activate(row)}
            onKeyDown={activateKey(row)}
            tabIndex={onRowClick ? 0 : undefined}
            role={onRowClick ? "button" : undefined}
            className={
              "rounded-card border border-cream-3 bg-white p-4 shadow-sm transition-colors " +
              (onRowClick
                ? "cursor-pointer active:bg-cream-2/50 focus:outline-none focus-visible:border-maroon"
                : "")
            }
          >
            {titleCols.length > 0 && (
              <div className="flex items-start gap-3 text-sm">
                {titleCols.map((c) => (
                  <div key={c.key} className="min-w-0 break-words last:flex-1">
                    {c.cell(row)}
                  </div>
                ))}
              </div>
            )}
            {lineCols.length > 0 && (
              <dl
                className={
                  "space-y-2 text-sm " +
                  (titleCols.length > 0 ? "mt-3 border-t border-cream-3 pt-3" : "")
                }
              >
                {lineCols.map((c) => (
                  <div
                    key={c.key}
                    className="flex items-start justify-between gap-4"
                  >
                    <dt className="shrink-0 pt-0.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                      {c.header}
                    </dt>
                    <dd className="min-w-0 break-words text-right">
                      {c.cell(row)}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {footerCols.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-cream-3 pt-3 text-sm">
                {footerCols.map((c) => (
                  <div key={c.key} className="min-w-0">
                    {c.cell(row)}
                  </div>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      {/* Tablet & desktop: the real table. */}
      <div className={"hidden md:block " + wrapperClass}>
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
