import type { ReactNode } from "react";
import {
  AlertTriangle,
  Code2,
  GitBranch,
  GitMerge,
  Play,
  RotateCcw,
  SplitSquareHorizontal,
  Timer,
} from "lucide-react";
import type { FlowNodeData } from "../FlowNode";
import { WhatsAppIcon } from "../nodeIcons";

/** One step the menu offers: its type, name, icon and icon box classes. */
export type StepChoice = {
  type: FlowNodeData["step_type"];
  label: string;
  iconBox: string;
  icon: ReactNode;
};

const CARMEN_ICON =
  "https://d2xsxph8kpxj0f.cloudfront.net/310419663030948028/XGJWpzb5zh76ZdoV37Q3K8/carmen-icon-CyF3DNNJ8Z9Uhfz7EpYJcQ.webp";

function box(bg: string, extra = ""): string {
  const base = `w-6 h-6 rounded-md ${bg} flex items-center justify-center shrink-0`;
  return extra ? `${base} ${extra}` : base;
}

/** The menu's sections, in order: actions, logic and tools. */
export const STEP_GROUPS: Array<{ title: string; steps: Array<StepChoice> }> = [
  {
    title: "פעולות",
    steps: [
      {
        type: "action",
        label: "פעולה",
        iconBox: box("bg-blue-500/15"),
        icon: <Play className="h-3.5 w-3.5 text-blue-500" />,
      },
      {
        type: "agent",
        label: "סוכן AI",
        iconBox: box("bg-orange-500/15", "overflow-hidden"),
        icon: (
          <img
            src={CARMEN_ICON}
            alt="כרמן"
            className="w-full h-full object-cover rounded-md"
          />
        ),
      },
      {
        type: "whatsapp_session",
        label: "שמור סשן שיחה",
        iconBox: box("bg-green-500/15"),
        icon: <WhatsAppIcon size={16} />,
      },
    ],
  },
  {
    title: "לוגיקה",
    steps: [
      {
        type: "condition",
        label: "תנאי (IF)",
        iconBox: box("bg-purple-500/15"),
        icon: <GitBranch className="h-3.5 w-3.5 text-purple-500" />,
      },
      {
        type: "switch",
        label: "מיתוג (Switch)",
        iconBox: box("bg-indigo-500/15"),
        icon: <SplitSquareHorizontal className="h-3.5 w-3.5 text-indigo-500" />,
      },
      {
        type: "merge",
        label: "מיזוג (Merge)",
        iconBox: box("bg-teal-500/15"),
        icon: <GitMerge className="h-3.5 w-3.5 text-teal-500" />,
      },
      {
        type: "loop",
        label: "לולאה (Loop)",
        iconBox: box("bg-cyan-500/15"),
        icon: <RotateCcw className="h-3.5 w-3.5 text-cyan-500" />,
      },
      {
        type: "error_branch",
        label: "טיפול בשגיאה",
        iconBox: box("bg-red-500/15"),
        icon: <AlertTriangle className="h-3.5 w-3.5 text-red-500" />,
      },
    ],
  },
  {
    title: "כלים",
    steps: [
      {
        type: "delay",
        label: "השהייה",
        iconBox: box("bg-emerald-500/15"),
        icon: <Timer className="h-3.5 w-3.5 text-emerald-500" />,
      },
      {
        type: "code",
        label: "קוד (Code)",
        iconBox: box("bg-slate-500/15"),
        icon: <Code2 className="h-3.5 w-3.5 text-slate-500" />,
      },
    ],
  },
];
