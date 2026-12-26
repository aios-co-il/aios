import { TENANT_A } from "../_shared/agent-runs/run-wrapper.test-fixture.ts";

export const RUN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const AGENT = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

/** Tenant-local resumable run shared by recovery scenarios. */
export const BASE_TABLES = {
  agent_runs: [
    {
      id: RUN,
      tenant_id: TENANT_A,
      agent_id: AGENT,
      goal: "work",
      status: "waiting_approval",
      current_step: 0,
      max_steps: 1,
      model: "gpt-4o-mini",
      context: {},
      total_tokens_in: 0,
      total_tokens_out: 0,
    },
  ],
  ai_agents: [
    {
      id: AGENT,
      tenant_id: TENANT_A,
      system_prompt: "system",
      engine: "gpt-4o-mini",
    },
  ],
};
