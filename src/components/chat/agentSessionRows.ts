import type { SessionMessage } from "@/lib/carmenSessionTranscript";

export interface UnifiedSession {
  id: string;
  source: "whatsapp" | "internal";
  title: string;
  subtitle: string;
  status: string | null;
  lastActivity: string | null;
  agentName: string;
  messages: Array<SessionMessage>;
  raw: { id: string };
}

export const SESSION_STATUS_LABELS: Record<
  string,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
  }
> = {
  active: { label: "פעיל", variant: "default" },
  paused: { label: "מושהה", variant: "secondary" },
  ended: { label: "הסתיים", variant: "outline" },
  expired: { label: "פג תוקף", variant: "outline" },
};

/** Read the optional embedded agent without claiming a foreign key absent from the generated schema. */
export function sessionAgentName(agent: unknown): string {
  return typeof agent === "object" &&
    agent !== null &&
    "name" in agent &&
    typeof agent.name === "string" &&
    agent.name
    ? agent.name
    : "כרמן";
}
