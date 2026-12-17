import type { LucideIcon } from "lucide-react";
import {
  Activity,
  AlertCircle,
  Brain,
  CheckCircle2,
  Clock,
  Eye,
  Shield,
  Wrench,
} from "lucide-react";

/** Label, colours and icon per run status; unknown statuses show as failed. */
export const STATUS_META: Record<
  string,
  { label: string; color: string; icon: LucideIcon }
> = {
  running: {
    label: "רץ",
    color: "bg-blue-500/10 text-blue-700",
    icon: Activity,
  },
  waiting_approval: {
    label: "ממתין לאישור",
    color: "bg-amber-500/10 text-amber-700",
    icon: Shield,
  },
  completed: {
    label: "הסתיים",
    color: "bg-emerald-500/10 text-emerald-700",
    icon: CheckCircle2,
  },
  failed: {
    label: "נכשל",
    color: "bg-destructive/10 text-destructive",
    icon: AlertCircle,
  },
  cancelled: {
    label: "בוטל",
    color: "bg-muted text-muted-foreground",
    icon: Clock,
  },
};

/** Icon per step kind; unknown kinds use Activity. */
export const STEP_ICON: Record<string, LucideIcon> = {
  plan: Brain,
  tool: Wrench,
  observation: Eye,
  approval_pending: Shield,
  reflection: Brain,
  final: CheckCircle2,
};
