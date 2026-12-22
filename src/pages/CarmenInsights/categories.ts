import {
  Brain,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";

export const CATEGORY_META: Record<
  string,
  { label: string; icon: LucideIcon; color: string }
> = {
  what_worked: {
    label: "מה עבד",
    icon: CheckCircle2,
    color: "text-emerald-600",
  },
  what_failed: {
    label: "מה לא עבד",
    icon: AlertTriangle,
    color: "text-rose-600",
  },
  instructions: {
    label: "הוראות מפורשות",
    icon: Sparkles,
    color: "text-amber-600",
  },
  style: { label: "העדפות סגנון", icon: Brain, color: "text-blue-600" },
  learned_facts: {
    label: "עובדות שנלמדו",
    icon: Brain,
    color: "text-purple-600",
  },
};
