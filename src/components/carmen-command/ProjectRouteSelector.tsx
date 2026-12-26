import { FolderKanban } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import type { PickableRoute } from "@/lib/chatProjectPick";

const MAIN = "main";

/**
 * The Claude project the chat talks to: the org's main agent, or one of the user's projects.
 * Shown only where the user has projects to pick from.
 */
export function ProjectRouteSelector({
  routes,
  value,
  onChange,
  className = "",
}: {
  routes: ReadonlyArray<PickableRoute>;
  /** The picked route's id, or null for the main agent. */
  value: string | null;
  onChange: (routeId: string | null) => void;
  className?: string;
}) {
  const current = routes.find((route) => route.id === value);
  return (
    <Select
      dir="rtl"
      value={current?.id ?? MAIN}
      onValueChange={(next) => onChange(next === MAIN ? null : next)}
    >
      <SelectTrigger
        aria-label="בחירת פרויקט"
        title="פרויקט — עם מי הצ'אט מדבר"
        className={`rounded-lg border-[var(--cc-line)] bg-[rgba(var(--cc-deep-rgb),0.6)] px-2 text-xs text-[var(--cc-text)] shadow-none ring-0 focus:ring-0 ${className}`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <FolderKanban className="h-3.5 w-3.5 shrink-0 text-[var(--cc-accent)]" />
          <span className="truncate">
            {current
              ? `${current.emoji ?? ""} ${current.label}`.trim()
              : "הסוכן הראשי"}
          </span>
        </span>
      </SelectTrigger>
      <SelectContent dir="rtl">
        <SelectItem value={MAIN}>הסוכן הראשי</SelectItem>
        {routes.map((route) => (
          <SelectItem key={route.id} value={route.id}>
            {`${route.emoji ?? ""} ${route.label}`.trim()}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
