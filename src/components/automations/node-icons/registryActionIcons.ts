import { LEAD_ACTION_TYPES, LEAD_ACTIONS } from "../leadActions";
import { MAILING_ACTION_TYPES, MAILING_ACTIONS } from "../mailingActions";
import type { NodeIconConfig } from "./types";

// Mailing actions share one purple style; icons come from the registry.
export const MAILING_NODE_ICONS: Record<string, NodeIconConfig> =
  Object.fromEntries(
    MAILING_ACTION_TYPES.map((t): [string, NodeIconConfig] => [
      t,
      {
        icon: MAILING_ACTIONS[t].icon,
        color: "#7c3aed",
        bgColor: "rgba(124,58,237,0.12)",
        borderColor: "rgba(124,58,237,0.35)",
        category: "action_crm",
      },
    ]),
  );

// Lead actions share the CRM green style; icons come from the registry.
export const LEAD_NODE_ICONS: Record<string, NodeIconConfig> =
  Object.fromEntries(
    LEAD_ACTION_TYPES.map((t): [string, NodeIconConfig] => [
      t,
      {
        icon: LEAD_ACTIONS[t].icon,
        color: "#16a34a",
        bgColor: "rgba(22,163,74,0.12)",
        borderColor: "rgba(22,163,74,0.35)",
        category: "action_crm",
      },
    ]),
  );
