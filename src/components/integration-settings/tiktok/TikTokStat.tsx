import type { ReactNode } from "react";

/** One account number tile. */
export function TikTokStat({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value?: number;
}) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="text-xl font-semibold mt-1">
        {(value ?? 0).toLocaleString("he-IL")}
      </div>
    </div>
  );
}
