import { Building2, Tag, type LucideIcon } from "lucide-react";
import {
  LEAD_ACTION_TYPES,
  isLeadAction,
  type LeadActionType,
} from "../../../supabase/functions/_shared/lead-actions/action-types.ts";

export { LEAD_ACTION_TYPES, isLeadAction, type LeadActionType };

export interface LeadActionMeta {
  label: string;
  /** Shown above the action's configuration. */
  hint: string;
  icon: LucideIcon;
}

/** The single registry of lead actions: labels, hints and icons. */
export const LEAD_ACTIONS: Record<LeadActionType, LeadActionMeta> = {
  add_lead_tag: {
    label: "הוסף תגית לליד",
    hint: "מצמיד לליד מהטריגר את התגיות שנבחרו. תגית שכבר על הליד לא תתווסף שוב. רץ גם על לידים שנמשכים מטופס פייסבוק.",
    icon: Tag,
  },
  assign_agency: {
    label: "שייך לסוכנות",
    hint: "מעביר את הליד מהטריגר לסוכנות שנבחרה בזמן שהאוטומציה רצה. אפשר להעביר אותו ידנית לסוכנות אחרת אחר כך. רץ גם על לידים שנמשכים מטופס פייסבוק.",
    icon: Building2,
  },
};

/** `{ value, label }` options for the action pickers. */
export const LEAD_ACTION_OPTIONS = LEAD_ACTION_TYPES.map((value) => ({
  value,
  label: LEAD_ACTIONS[value].label,
}));

/** Labels keyed by action type, to spread into the label maps. */
export const LEAD_ACTION_LABELS: Record<string, string> = Object.fromEntries(
  LEAD_ACTION_OPTIONS.map((o): [string, string] => [o.value, o.label]),
);

/** Icons keyed by action type, to spread into the icon maps. */
export const LEAD_ACTION_ICONS: Record<string, LucideIcon> = Object.fromEntries(
  LEAD_ACTION_TYPES.map((t): [string, LucideIcon] => [t, LEAD_ACTIONS[t].icon]),
);
