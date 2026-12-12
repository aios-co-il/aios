/** Icons for flow-logic steps, by step type. */
import {
  AlertTriangle,
  Play,
  GitBranch,
  Timer,
  MessageSquare,
  GitMerge,
  RotateCcw,
  Code2,
  SplitSquareHorizontal,
  Zap,
} from "lucide-react";
import { WhatsAppIcon } from "./chatBrandIcons";
import type { NodeIconConfig } from "./types";

export const FLOW_LOGIC_ICONS: Record<string, NodeIconConfig> = {
  // ── Flow Logic (step_type based) ─────────────────────────────────────────
  trigger: {
    icon: Zap,
    color: "#f59e0b",
    bgColor: "rgba(245,158,11,0.12)",
    borderColor: "rgba(245,158,11,0.35)",
    category: "flow_logic",
  },
  action: {
    icon: Play,
    color: "#3b82f6",
    bgColor: "rgba(59,130,246,0.12)",
    borderColor: "rgba(59,130,246,0.35)",
    category: "flow_logic",
  },
  condition: {
    icon: GitBranch,
    color: "#a855f7",
    bgColor: "rgba(168,85,247,0.12)",
    borderColor: "rgba(168,85,247,0.35)",
    category: "flow_logic",
  },
  switch: {
    icon: SplitSquareHorizontal,
    color: "#6366f1",
    bgColor: "rgba(99,102,241,0.12)",
    borderColor: "rgba(99,102,241,0.35)",
    category: "flow_logic",
  },
  delay: {
    icon: Timer,
    color: "#10b981",
    bgColor: "rgba(16,185,129,0.12)",
    borderColor: "rgba(16,185,129,0.35)",
    category: "flow_logic",
  },
  merge: {
    icon: GitMerge,
    color: "#14b8a6",
    bgColor: "rgba(20,184,166,0.12)",
    borderColor: "rgba(20,184,166,0.35)",
    category: "flow_logic",
  },
  loop: {
    icon: RotateCcw,
    color: "#06b6d4",
    bgColor: "rgba(6,182,212,0.12)",
    borderColor: "rgba(6,182,212,0.35)",
    category: "flow_logic",
  },
  code: {
    icon: Code2,
    color: "#64748b",
    bgColor: "rgba(100,116,139,0.12)",
    borderColor: "rgba(100,116,139,0.35)",
    category: "flow_logic",
  },
  error_branch: {
    icon: AlertTriangle,
    color: "#ef4444",
    bgColor: "rgba(239,68,68,0.12)",
    borderColor: "rgba(239,68,68,0.35)",
    category: "flow_logic",
  },
  whatsapp_session: {
    icon: MessageSquare,
    color: "#16a34a",
    bgColor: "rgba(22,163,74,0.12)",
    borderColor: "rgba(22,163,74,0.35)",
    BrandIcon: WhatsAppIcon,
    category: "flow_logic",
  },
};
