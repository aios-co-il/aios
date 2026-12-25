/** One HTTP scenario through the goal-execution-center handler. */
export type Scenario = {
  label: string;
  method?: "OPTIONS" | "POST";
  auth?: string | null;
  body?: Record<string, unknown>;
};

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const SERVICE_KEY = "test-service-role-key-goal-exec";

/** Fixed scenarios; digest pins dispatch and auth gates before the folder split. */
export const scenarios: Array<Scenario> = [
  { label: "options", method: "OPTIONS" },
  { label: "no auth", method: "POST", auth: null },
  {
    label: "missing tenant",
    method: "POST",
    auth: SERVICE_KEY,
    body: { action: "list" },
  },
  {
    label: "unknown action",
    method: "POST",
    auth: SERVICE_KEY,
    body: { action: "nope", tenant_id: TENANT },
  },
  {
    label: "list empty",
    method: "POST",
    auth: SERVICE_KEY,
    body: { action: "list", tenant_id: TENANT },
  },
  {
    label: "find_duplicates no title",
    method: "POST",
    auth: SERVICE_KEY,
    body: { action: "find_duplicates", tenant_id: TENANT },
  },
  {
    label: "get missing goal",
    method: "POST",
    auth: SERVICE_KEY,
    body: { action: "get", tenant_id: TENANT, id: "missing-goal" },
  },
  {
    label: "autonomous_status no id",
    method: "POST",
    auth: SERVICE_KEY,
    body: { action: "autonomous_status", tenant_id: TENANT },
  },
  {
    label: "manual_guidance missing",
    method: "POST",
    auth: SERVICE_KEY,
    body: { action: "manual_guidance", tenant_id: TENANT },
  },
  {
    label: "run_iteration no id",
    method: "POST",
    auth: SERVICE_KEY,
    body: { action: "run_iteration", tenant_id: TENANT },
  },
];
