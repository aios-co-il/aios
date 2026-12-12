// Stored rows, env and API answers of one agent-channel-send
// characterization scenario, drawn in a fixed order from its seeded source.

import type { Answer } from "../_shared/agent-channel/direct-network.test-fixture.ts";
import {
  brainEnv,
  pick,
  processEnv,
  type Rand,
  storedRows,
} from "../_shared/agent-channel/direct-worlds.test-fixture.ts";
import {
  CLAUDE,
  CURSOR,
  GROK,
  WORKSPACE,
} from "../_shared/agent-channel/direct-answers.test-fixture.ts";
import { storeRows } from "../_shared/agent-channel/store-worlds.test-fixture.ts";

const LEVELS = ["full", "bugfix", "read_only", null];

/** The user's Carmen permissions row, or none (no row = no limits). */
function accessRow(r: Rand): Array<Record<string, unknown>> {
  if (r() < 0.4) {
    return [];
  }
  const access: Record<string, unknown> = {};
  for (const slug of ["cursor", "grok", "parliament", "internal", "claude"]) {
    if (r() < 0.6) {
      access[slug] = pick(r, LEVELS);
    }
  }
  return [{ enabled: r() < 0.85, brain_access: pick(r, [access, null, {}]) }];
}

/** Rows each table answers with; a missing key answers no rows. */
export function handlerRows(r: Rand): Record<string, unknown> {
  const rows: Record<string, unknown> = {
    ...storeRows(r),
    ...storedRows(r),
    "GET carmen_command_center_access": accessRow(r),
  };
  if (r() < 0.95) {
    rows["GET /auth/v1/user"] = {
      id: "u1",
      aud: "authenticated",
      role: "authenticated",
    };
  }
  if (r() < 0.35) {
    const slug = pick(r, ["smart", "gemini-flash"]);
    const routes = (rows["GET agent_brain_routes"] as Array<unknown>) ?? [];
    rows["GET agent_brain_routes"] = [
      ...routes,
      {
        id: "r-model",
        tenant_id: "t1",
        slug,
        label: slug,
        route_type: "model",
        provider: "model",
        config: pick(r, [
          {},
          { router: "free_first" },
          { model: "google/gemini-flash" },
        ]),
        active: true,
      },
    ];
  }
  if (r() < 0.75) {
    rows["GET tenant_users"] = [
      { user_id: "u1", tenant_id: "t1", role: "member" },
    ];
  }
  if (r() < 0.8) {
    rows["GET ai_agents"] = [
      {
        id: "agent-9",
        name: "Carmen",
        is_carmen: true,
        is_active: true,
        tenant_id: "t1",
      },
    ];
  }
  return rows;
}

/** Brain and process env of the deployment. */
export function handlerEnv(r: Rand): Record<string, string> {
  return { ...brainEnv(r), ...processEnv(r) };
}

/** One answer per external API: brains launch concurrently. */
export function handlerAnswers(r: Rand): Record<string, Array<Answer>> {
  return {
    "cursor-runs": [pick(r, CURSOR)],
    "cursor-POST": [pick(r, CURSOR)],
    "cursor-GET": [pick(r, CURSOR)],
    claude: [pick(r, CLAUDE)],
    workspace: [pick(r, WORKSPACE)],
    grok: [pick(r, GROK)],
  };
}

export function handlerFailures(r: Rand): Array<string> {
  if (r() >= 0.2) {
    return [];
  }
  return [
    pick(r, [
      "GET /auth/v1/user",
      "POST ai_conversations",
      "PATCH ai_conversations",
      "POST ai_conversation_messages",
      "GET ai_conversation_messages",
      "POST agent_brain_routes",
      "GET agent_brain_routes",
      "GET carmen_command_center_access",
      "POST agent_channel_sessions",
    ]),
  ];
}
