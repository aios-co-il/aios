import { Globe, Lock, Users, type LucideIcon } from "lucide-react";

/** Who can use a per-user connection. */
export type Visibility = "private" | "org" | "shared";

/** One option of the selector. */
export type VisibilityOption = {
  value: Visibility;
  label: string;
  description: string;
  Icon: LucideIcon;
  iconClass: string;
  badge?: string;
};

/** The options, in display order. */
export const VISIBILITY_OPTIONS: Array<VisibilityOption> = [
  {
    value: "private",
    label: "פרטי",
    description: "רק אתה יכול להשתמש בחיבור זה",
    Icon: Lock,
    iconClass: "h-4 w-4 text-muted-foreground",
  },
  {
    value: "org",
    label: "כל הארגון",
    description: "כל חברי הארגון יכולים להשתמש בחיבור זה",
    Icon: Globe,
    iconClass: "h-4 w-4 text-blue-500",
    badge: "מומלץ",
  },
  {
    value: "shared",
    label: "משתמשים ספציפיים",
    description: "בחר בדיוק אילו משתמשים יקבלו גישה",
    Icon: Users,
    iconClass: "h-4 w-4 text-violet-500",
  },
];

/** The label shown in the success toast. */
export const VISIBILITY_LABELS: Record<Visibility, string> = {
  private: "פרטי",
  org: "כל הארגון",
  shared: "משתמשים ספציפיים",
};
