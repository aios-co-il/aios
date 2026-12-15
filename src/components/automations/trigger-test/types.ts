/** Data sent as the trigger's payload in a test run. */
export type TestPayload = Record<string, unknown>;

export interface TriggerTestPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  automationId: string;
  automationName: string;
  triggerType: string;
  triggerConfig?: Record<string, unknown>;
}

export interface StepResult {
  step_id?: string;
  action_type?: string;
  success: boolean;
  error?: string;
  output?: unknown;
}

export interface TestResult {
  success?: boolean;
  error?: string;
  steps?: Array<StepResult>;
  agent_output?: string;
  flow?: unknown;
}

export interface FieldDef {
  key: string;
  label: string;
  type: "text" | "textarea" | "select" | "json";
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
}

/** A lead, client or task offered in the record picker. */
export interface TestRecord {
  id: string;
  contact_name?: string | null;
  title?: string | null;
  phone?: string | null;
  email?: string | null;
  source?: string | null;
  status?: string | null;
  notes?: string | null;
  description?: string | null;
}
