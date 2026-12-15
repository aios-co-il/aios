/**
 * Characterization test of the trigger test panel, written on the
 * single-file component before it moved to trigger-test/. Every trigger
 * type the panel knows (and an unknown one) is walked once: pick records,
 * type in every field, pick every option, run twice, open the raw result.
 * The snapshot keeps a hash of the HTML after each move, plus every call.
 */
import { createHash } from "node:crypto";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { html, settle, walkPanel } from "./triggerTestSteps.test-fixture";
import {
  fakeSupabase,
  log,
  world,
  type Outcome,
} from "./triggerTestWorld.test-fixture";
import { TriggerTestPanel } from "@/components/automations/TriggerTestPanel";

vi.mock("@/integrations/supabase/client", () => ({ supabase: fakeSupabase }));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({
    toast: (t: object) => log.push(`toast ${JSON.stringify(t)}`),
  }),
}));

const TRIGGERS = [
  "carmen_whatsapp_session",
  "client_created",
  "client_note_added",
  "client_status_changed",
  "email_received",
  "facebook_lead_form",
  "google_calendar_event_created",
  "google_form_submitted",
  "google_sheet_new_row",
  "google_sheet_row_updated",
  "inbound_webhook_lead",
  "inbound_webhook_task",
  "instagram_message",
  "lead_created",
  "lead_inactive_days",
  "lead_note_added",
  "lead_status_changed",
  "lead_updated",
  "manual_command",
  "meeting_cancelled",
  "meeting_created",
  "meeting_updated",
  "scheduled_daily",
  "scheduled_monthly",
  "scheduled_weekly",
  "stripe_payment",
  "task_assigned",
  "task_collaborator_added",
  "task_completed",
  "task_created",
  "task_overdue",
  "task_status_changed",
  "task_update_added",
  "telegram_message_received",
  "whatsapp_message_received",
  "something_new",
];
const OUTCOMES: Array<Outcome> = [
  "ok",
  "failed",
  "dataError",
  "error",
  "throw",
];

beforeAll(() => {
  // Meeting and calendar triggers default to today's date.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-12T08:30:00Z"));
  Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
  });
});

afterEach(cleanup);

describe("TriggerTestPanel (characterization)", () => {
  for (const [i, triggerType] of TRIGGERS.entries()) {
    it(triggerType, async () => {
      log.length = 0;
      world.outcome = OUTCOMES[i % OUTCOMES.length];
      world.empty = i % 7 === 3;
      const steps: Array<string> = [];
      await act(async () => {
        render(
          withTestQuery(
            <TriggerTestPanel
              open
              onOpenChange={(open) => log.push(`open ${open}`)}
              automationId="auto-1"
              automationName="בדיקה"
              triggerType={triggerType}
              triggerConfig={{ any: 1 }}
            />,
          ),
        );
      });
      await settle();
      steps.push(html());
      await walkPanel(steps);
      const hash = createHash("sha256")
        .update(JSON.stringify(steps))
        .digest("hex");
      expect({ hash, log: [...log] }).toMatchSnapshot();
    });
  }
});
