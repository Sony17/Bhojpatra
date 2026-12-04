/**
 * Reusable pill tab bar (generalised from the VendorDashboard pattern).
 * Controlled — parent owns the active id. Wraps onto extra lines on narrow
 * screens so every tab stays visible (a hidden-scrollbar strip cut tabs off
 * on phones with no hint that more existed).
 */
export interface TabItem {
  id: string;
  label: string;
}

interface TabsProps {
  tabs: TabItem[];
  active: string;
  onChange: (id: string) => void;
  className?: string;
}

export default function Tabs({ tabs, active, onChange, className = "" }: TabsProps) {
  return (
    <div className={"flex flex-wrap gap-2 sm:gap-2.5 " + className}>
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            aria-pressed={isActive}
            className={
              "shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm sm:px-5 font-medium transition-colors " +
              (isActive
                ? "bg-maroon text-cream"
                : "bg-cream-2 text-ink-soft hover:bg-cream-3")
            }
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
