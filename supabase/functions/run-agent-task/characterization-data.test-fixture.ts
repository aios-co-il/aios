// Task, agent and notify builders shared by the run-agent-task characterization scenarios.
export const T = "22222222-2222-4222-8222-222222222222";
export const baseTask = (x: Record<string, unknown> = {}) => ({
  id: "task1",
  tenant_id: T,
  agent_id: "ag1",
  title: "דוח",
  description: "תכין דוח לקוחות",
  status: "pending",
  result: null,
  run_count: 0,
  started_at: null,
  created_by: "u9",
  batch_id: null,
  is_dangerous: false,
  engine_model: null,
  task_skills: null,
  task_mode: null,
  ...x,
});
export const notify = (x: Record<string, unknown> = {}) => ({
  surface: "whatsapp",
  tenant_id: T,
  automation_id: "auto1",
  connection_user_id: "cu",
  chat_id: "972501234567@c.us",
  phone_number: "972501234567",
  is_group: false,
  ...x,
});
export const steps = (u: URL) =>
  u.searchParams.get("step_type") === "eq.trigger"
    ? [{ automation_id: "auto9", configuration: { scope_mode: "all" } }]
    : [
        {
          action_type: "send_manus_message",
          configuration: { instance_id: "i" },
          created_at: "x",
        },
      ];
export const agentData = {
  "GET ai_agents": [{ id: "ag1", name: "Carmen" }],
  "GET automation_flow_steps": steps,
  "GET tenant_integrations": [
    {
      id: "ti",
      integration_type: "manus_wa",
      api_key: "k",
      settings: { instance_id: "i" },
      is_active: true,
    },
  ],
};
export const outs = ["סיימתי את הדוח", "לא הספקתי הכל", "", "x".repeat(2000)];
export const aiResults = (o: string, tools = 2) => ({
  s: 200,
  b: { output: o, tools_used: Array(tools).fill("t"), tool_log: [{ a: 1 }] },
});
export const shutdownJob = (rc: number, nd: boolean) =>
  baseTask({
    run_count: rc,
    result: { campaign_shutdown_job: { client_id: "c1", notify_david: nd } },
  });

/** The 287 scenarios of the pre-split differential run. */
