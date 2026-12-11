import { Archive, Check, Clock3, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/** Icon for a creative project's status in the project list. */
export function StatusDot({ status }: { status: string }) {
  const config =
    status === "waiting_approval"
      ? { icon: Clock3, className: "text-amber-500" }
      : status === "approved" || status === "published"
        ? { icon: Check, className: "text-emerald-500" }
        : status === "archived"
          ? { icon: Archive, className: "text-gray-400" }
          : { icon: Sparkles, className: "text-pink-500" };
  const Icon = config.icon;
  return (
    <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", config.className)} />
  );
}
