export interface StepTypeStyle {
  label: string;
  color: string;
  bgClass: string;
  headerClass: string;
  iconClass: string;
}

/** Look of each step type; flow-logic steps use it instead of their icon. */
export const STEP_TYPE_STATIC: Record<string, StepTypeStyle> = {
  trigger: {
    label: "טריגר",
    color: "#f59e0b",
    bgClass: "bg-amber-500/10 border-amber-500/40",
    headerClass: "bg-amber-500/20",
    iconClass: "text-amber-500",
  },
  action: {
    label: "פעולה",
    color: "#3b82f6",
    bgClass: "bg-blue-500/10 border-blue-500/40",
    headerClass: "bg-blue-500/20",
    iconClass: "text-blue-500",
  },
  condition: {
    label: "תנאי (IF)",
    color: "#a855f7",
    bgClass: "bg-purple-500/10 border-purple-500/40",
    headerClass: "bg-purple-500/20",
    iconClass: "text-purple-500",
  },
  switch: {
    label: "מיתוג (Switch)",
    color: "#6366f1",
    bgClass: "bg-indigo-500/10 border-indigo-500/40",
    headerClass: "bg-indigo-500/20",
    iconClass: "text-indigo-500",
  },
  delay: {
    label: "השהייה",
    color: "#10b981",
    bgClass: "bg-emerald-500/10 border-emerald-500/40",
    headerClass: "bg-emerald-500/20",
    iconClass: "text-emerald-500",
  },
  agent: {
    label: "סוכן AI",
    color: "#f97316",
    bgClass: "bg-orange-500/10 border-orange-500/40",
    headerClass: "bg-orange-500/20",
    iconClass: "text-orange-500",
  },
  whatsapp_session: {
    label: "סשן שיחה",
    color: "#16a34a",
    bgClass: "bg-green-600/10 border-green-600/40",
    headerClass: "bg-green-600/20",
    iconClass: "text-green-600",
  },
  merge: {
    label: "מיזוג (Merge)",
    color: "#14b8a6",
    bgClass: "bg-teal-500/10 border-teal-500/40",
    headerClass: "bg-teal-500/20",
    iconClass: "text-teal-500",
  },
  loop: {
    label: "לולאה (Loop)",
    color: "#06b6d4",
    bgClass: "bg-cyan-500/10 border-cyan-500/40",
    headerClass: "bg-cyan-500/20",
    iconClass: "text-cyan-500",
  },
  code: {
    label: "קוד (Code)",
    color: "#64748b",
    bgClass: "bg-slate-500/10 border-slate-500/40",
    headerClass: "bg-slate-500/20",
    iconClass: "text-slate-500",
  },
  error_branch: {
    label: "טיפול בשגיאה",
    color: "#ef4444",
    bgClass: "bg-red-500/10 border-red-500/40",
    headerClass: "bg-red-500/20",
    iconClass: "text-red-500",
  },
};

const LOGIC_STEP_TYPES = [
  "condition",
  "switch",
  "delay",
  "merge",
  "loop",
  "code",
  "error_branch",
];

export function isLogicStep(stepType: string) {
  return LOGIC_STEP_TYPES.includes(stepType);
}
