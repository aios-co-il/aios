import type { Row } from "../testing/fake-supabase-rows.ts";
import { leadWorld } from "./lead-db.test-fixture.ts";
import { NOW, ORG, message, salesOrg } from "./lead-world.test-fixture.ts";
import { outside } from "./outside.test-fixture.ts";
import { sendTimedMessages } from "./timed-messages.ts";

export const HOUR_TEXT = "{{name}}, רק מוודא שההודעה הגיעה";
export const DAY_TEXT = "היי {{name}}, מתי נוח לדבר?";

/** The sales org with its timed texts on. */
export function timedOrg(): Record<string, Array<Row>> {
  const org = salesOrg();
  Object.assign(Object(org.automation_flow_steps[0].configuration), {
    carmen_lead_follow_up_hour: HOUR_TEXT,
    carmen_lead_follow_up_day: DAY_TEXT,
    carmen_lead_meeting_reminder: "היי {{name}}, פגישה {{date}} בשעה {{time}}",
  });
  return org;
}

/** timedOrg, whose lead got the first message `minutes` ago and never answered. */
export function silentOrg(minutes: number): Record<string, Array<Row>> {
  const org = timedOrg();
  org.leads[0].agent_first_message_at = new Date(
    NOW - minutes * 60_000,
  ).toISOString();
  org.chat_messages.push(
    message("outbound", "היי דנה", minutes, { send_kind: "carmen" }),
  );
  return org;
}

/** One run of the org's timed messages. */
export async function run(
  tables: Record<string, Array<Row>>,
  now = NOW,
  recipient?: Row,
  hooks: Parameters<typeof leadWorld>[2] & { sent?: Row } = {},
) {
  const { db } = leadWorld(tables, recipient, hooks);
  const net = outside(null, undefined, hooks.sent);
  const result = await sendTimedMessages(db, ORG, now, net.fetch);
  return {
    ...result,
    sends: net.sends,
    texts: net.sends.map((send) => send.message),
  };
}
