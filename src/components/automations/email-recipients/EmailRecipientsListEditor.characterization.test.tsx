/**
 * Characterization test of the email recipients editor, written on the single
 * EmailRecipientsListEditor.tsx before it moved to email-recipients/. It pins
 * the markup after every step, each onChange value, the tenant-scoped reads of
 * leads and clients, and the legacy config migration.
 */
import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import "../recipients/recipientsSelectStub.test-fixture";
import { EmailRecipientsListEditor } from "./EmailRecipientsListEditor";
import type { EmailRecipient } from "./emailRecipientTypes";
import { migrateLegacyEmailRecipients } from "./migrateLegacyEmailRecipients";
import { settle, walkEditor } from "./emailRecipientsWalk.test-fixture";
import { calls, world } from "./emailRecipientsWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("./emailRecipientsWorld.test-fixture")).fakeSupabase,
}));

const FIELDS = [
  { key: "email", label: "אימייל" },
  { key: "work_email", label: "מייל עבודה" },
  { key: "phone", label: "טלפון" },
  { key: "אימייל_נוסף", label: "נוסף" },
  { key: "gmail_id", label: "ג'ימייל" },
  { key: "name", label: "שם" },
];

function Harness(props: {
  tenantId?: string;
  fields: typeof FIELDS;
  start: Array<EmailRecipient>;
}) {
  const [value, setValue] = useState(props.start);
  return (
    <EmailRecipientsListEditor
      tenantId={props.tenantId}
      availableFields={props.fields}
      value={value}
      onChange={(next) => {
        calls.push(`change ${JSON.stringify(next)}`);
        setValue(next);
      }}
    />
  );
}

async function run(
  start: Array<EmailRecipient>,
  fields = FIELDS,
  tenantId: string | undefined = "t1",
) {
  calls.length = 0;
  const steps: Array<string> = [];
  render(
    withTestQuery(
      <Harness tenantId={tenantId} fields={fields} start={start} />,
    ),
  );
  await settle();
  steps.push(document.body.innerHTML);
  await walkEditor(steps);
  cleanup();
  return createHash("sha256")
    .update(JSON.stringify([steps, calls]))
    .digest("hex")
    .slice(0, 16);
}

const LEGACY: Array<Record<string, unknown>> = [
  {},
  { email_recipients: [{ type: "email_manual", email: "x@y.z" }] },
  { email_recipients: [], to_email: "a@b.c" },
  { to_email: "", email_field: "work_email" },
  { email_field: "" },
  { email_recipients: "bad" },
];

describe("EmailRecipientsListEditor (characterization)", () => {
  it("migrates legacy configs", () => {
    const out = [
      ...LEGACY.map((cfg) => migrateLegacyEmailRecipients(cfg)),
      migrateLegacyEmailRecipients(null as unknown as Record<string, unknown>),
    ];
    expect(createHash("sha256").update(JSON.stringify(out)).digest("hex")).toBe(
      "60670f0832f885b6a7c58a9983ce7a24154744969dbc677012b30368b0473ac0",
    );
  });

  it("walks every type, list and read outcome", async () => {
    const hashes: Array<string> = [];
    world.fail = false;
    hashes.push(await run([]));
    hashes.push(
      await run(
        [
          { type: "contact_lookup", entity: "client", id: "c2" },
          { type: "email_manual", email: "z@z.z" },
          { type: "email_field", field: "work_email" },
        ],
        FIELDS.slice(2),
      ),
    );
    hashes.push(await run([{ type: "email_field", field: "x" }], []));
    hashes.push(await run([], FIELDS.slice(0, 2)));
    world.fail = true;
    hashes.push(
      await run([{ type: "contact_lookup", entity: "lead", id: "" }]),
    );
    world.fail = false;
    hashes.push(await run([], FIELDS, ""));
    expect(hashes).toEqual([
      "02de5806c5e404d7",
      "5ab141abf03a7915",
      "1f6669f791c3f323",
      "8fa98767a502536f",
      "d4ed5a5deb1f4a51",
      "934f6582e3daa107",
    ]);
  });
});
