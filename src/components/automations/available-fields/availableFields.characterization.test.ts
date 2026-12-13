/**
 * Characterization of getAvailableFields: every trigger type (and unknown
 * ones) with seeded trigger configs, including Facebook form fields, called
 * twice to catch shared state; the answers fold into one digest. Pinned on
 * the single-file availableFields.ts before it was split.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getAvailableFields } from "../availableFields";

const DIGEST =
  "ac242b5fdcf74fbcd1bfb5ea25d2448d1bffb89de16f7352067daa80ab7b19aa";

const TRIGGERS = [
  undefined,
  "",
  "lead_created",
  "inbound_webhook_task",
  "facebook_lead_form",
  "inbound_webhook_lead",
  "lead_status_changed",
  "client_created",
  "client_status_changed",
  "task_assigned",
  "task_status_changed",
  "task_overdue",
  "meeting_created",
  "manual_command",
  "whatsapp_message_received",
  "integration_disconnected",
  "integration_reconnected",
  "ad_account_blocked",
  "unknown_trigger",
];

const CONFIGS = [
  undefined,
  {},
  { lead_source: "facebook_form" },
  { lead_source: "facebook_form", facebook_form_fields: "x" },
  {
    lead_source: "facebook_form",
    facebook_form_fields: [
      { key: "budget", label: "תקציב" },
      { key: "city", label: "" },
      { key: "budget", label: "שוב" },
    ],
  },
  { lead_source: "website", facebook_form_fields: [{ key: "a", label: "A" }] },
];

describe("getAvailableFields", () => {
  it("keeps the fields of every trigger", () => {
    const lines: Array<string> = [];
    for (const trigger of TRIGGERS) {
      for (const config of CONFIGS) {
        const first = getAvailableFields(trigger, config);
        first.push({ key: "mutated", label: "mutated" });
        lines.push(
          JSON.stringify({
            trigger,
            config,
            again: getAvailableFields(trigger, config),
          }),
        );
      }
    }
    const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
    expect(digest).toBe(DIGEST);
  });
});
