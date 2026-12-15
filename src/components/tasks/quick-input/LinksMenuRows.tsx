import { ChevronRight, type LucideIcon } from "lucide-react";

/** A row of the compact links menu: what it sets and its current value. */
export function MenuRow({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-right text-xs hover:bg-muted"
    >
      <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <span className="font-medium shrink-0">{label}</span>
      <span className="truncate flex-1 text-muted-foreground">{value}</span>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 rotate-180 text-muted-foreground" />
    </button>
  );
}

/** Returns from a links panel to the menu. */
export function BackRow({
  label,
  onBack,
}: {
  label: string;
  onBack: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onBack}
      className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
    >
      <ChevronRight className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}
