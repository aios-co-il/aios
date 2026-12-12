/** The AI agent step's settings, as the flow stores them. */
export interface AgentStepSettings {
  agent_id?: string;
  skin_slugs?: unknown;
  step_instruction?: string;
  output_format?: string;
}

/** An active AI agent of the tenant. */
export interface FlowAgentRow {
  id: string;
  name: string;
  engine?: string | null;
  personality?: string | null;
  talent?: string | null;
}

/** A skin (ai_skills row) the step can pin: global, or the tenant's own override. */
export interface AgentSkinRow {
  slug: string;
  name: string;
  scope: string;
}

/** Sets one setting of the step. */
export type AgentConfigChange = (key: string, value: unknown) => void;

export type FieldOption = { key: string; label: string };
