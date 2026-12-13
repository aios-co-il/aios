/**
 * Characterization of EmailWebhookMappingPanel: seeded configurations,
 * trigger fields, trigger types and automation ids are rendered, every copy
 * button is pressed, and the markup and clipboard calls fold into one digest.
 * Pinned on the single-file panel before it was split.
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmailWebhookMappingPanel } from "../EmailWebhookMappingPanel";

const copies: Array<Array<unknown>> = [];
vi.mock("@/lib/copyToClipboard", () => ({
  copyToClipboard: (...args: Array<unknown>) => {
    copies.push(args);
    return Promise.resolve(true);
  },
}));

const DIGEST =
  "e32ed53f81922e0ec664be209be5bddd80c7b4fdcfd3969cac19c31a77b300b7";

function rng(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

const TEMPLATES = [
  undefined,
  "",
  "שלום {{name}}",
  "{{email}} / {{ phone }} / {{agent_output}}",
  "{{company}} {{name}} {{name}}",
];
const RECIPIENTS = [
  undefined,
  "x",
  [],
  [{ type: "email_field", field: "email" }],
  [
    { type: "email_field", field: "owner_email" },
    { type: "email_manual", email: "a@b.co" },
    { type: "email_field" },
  ],
];
const FIELDS = [
  [],
  [{ key: "name", label: "שם" }],
  [
    { key: "email", label: "מייל" },
    { key: "phone", label: "טלפון" },
    { key: "company", label: "חברה" },
  ],
];

function props(r: () => number) {
  return {
    configuration: {
      subject_template: pick(r, TEMPLATES),
      body_template: pick(r, TEMPLATES),
      email_recipients: pick(r, RECIPIENTS),
    },
    availableFields: pick(r, FIELDS),
    triggerType: pick(r, [undefined, "inbound_webhook_task", "lead_created"]),
    automationId: pick(r, [undefined, "", "auto-1"]),
  };
}

afterEach(cleanup);

describe("EmailWebhookMappingPanel", () => {
  it("keeps its markup and copy actions", () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.test");
    const lines: Array<string> = [];
    for (let seed = 0; seed < 400; seed++) {
      copies.length = 0;
      const p = props(rng(seed));
      const { container } = render(<EmailWebhookMappingPanel {...p} />);
      const html = container.innerHTML;
      container.querySelectorAll("button").forEach((b) => fireEvent.click(b));
      lines.push(JSON.stringify({ p, html, copies }));
      cleanup();
    }
    vi.unstubAllEnvs();
    const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
    expect(digest).toBe(DIGEST);
  });
});
