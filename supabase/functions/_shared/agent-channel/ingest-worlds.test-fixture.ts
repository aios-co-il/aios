// Stored rows of one ingest.ts characterization scenario, drawn in a fixed
// order from its seeded random source.

import { SEND_MANUS_FN } from "../whatsapp/send-result.ts";
import { pick, type Rand } from "./direct-worlds.test-fixture.ts";
import { runRows } from "./parliament-worlds.test-fixture.ts";
import { sessionRow } from "./store-worlds.test-fixture.ts";

/** Session metadata: a WhatsApp reply target, a meeting job, or neither. */
function sessionMetadata(r: Rand): unknown {
  const roll = r();
  if (roll < 0.35) {
    return {
      reply_whatsapp: {
        integration_id: pick(r, ["int-1", ""]),
        phone_number: "972501234567",
        connection_user_id: pick(r, ["u1", null]),
      },
    };
  }
  if (roll < 0.45) {
    return {
      purpose: "meeting_summary",
      target_type: pick(r, ["client", "lead", "nope"]),
      target_id: "cl-1",
      tenant_id: "t1",
      target_name: "Acme",
      recording_id: "rec-1",
    };
  }
  return pick(r, [null, {}, { a: 1 }]);
}

/** The stored session, with fields ingest compares against the payload. */
function session(r: Rand): Record<string, unknown> {
  return {
    ...sessionRow(r),
    tenant_id: pick(r, ["t1", "t1", "t2"]),
    conversation_id: pick(r, ["c1", "c1", "c2"]),
    provider: pick(r, ["cursor", "grok", "codex", "claude", "parliament"]),
    metadata: sessionMetadata(r),
  };
}

/** Rows each table answers with; a missing key answers no rows. */
export function ingestRows(r: Rand): Record<string, unknown> {
  const rows: Record<string, unknown> = {};
  if (r() < 0.6) {
    rows["GET agent_channel_sessions"] = [session(r)];
  }
  if (r() < 0.6) {
    rows["GET ai_conversations"] = [
      { id: "c1", tenant_id: pick(r, ["t1", "t2", null]), status: "waiting" },
    ];
  }
  if (r() < 0.3) {
    rows["GET ai_conversation_messages"] = [{ id: "m-old", content: "x" }];
  }
  if (r() < 0.4) {
    rows["GET dev_tasks"] = [
      {
        id: "dt-1",
        tenant_id: "t1",
        status: pick(r, ["in_progress", "done", "queued"]),
        pr_url: pick(r, [null, "https://github.com/x/y/pull/1"]),
        conversation_id: "c1",
      },
    ];
  }
  if (r() < 0.3) {
    Object.assign(rows, runRows(r));
  }
  return rows;
}

export function ingestFailures(r: Rand): Array<string> {
  if (r() >= 0.25) {
    return [];
  }
  return [
    pick(r, [
      "POST ai_conversation_messages",
      "PATCH agent_channel_sessions",
      "GET agent_channel_sessions",
      "PATCH ai_conversations",
      "POST agent_action_log",
      "PATCH dev_tasks",
      `POST /functions/v1/${SEND_MANUS_FN}`,
    ]),
  ];
}
