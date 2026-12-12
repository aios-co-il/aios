import type React from "react";
import type { LucideIcon } from "lucide-react";

export interface NodeIconConfig {
  /** Lucide icon component (used as fallback or overlay) */
  icon: LucideIcon;
  /** Primary color (text/stroke) */
  color: string;
  /** Background color (light tint) */
  bgColor: string;
  /** Border color */
  borderColor: string;
  /** Optional brand image component */
  BrandIcon?: React.FC<{ size?: number }>;
  /** Category for grouping */
  category:
    | "trigger_lead"
    | "trigger_client"
    | "trigger_task"
    | "trigger_meeting"
    | "trigger_message"
    | "trigger_google"
    | "trigger_schedule"
    | "trigger_integration"
    | "trigger_chat"
    | "action_message"
    | "action_crm"
    | "action_system"
    | "flow_logic";
}
