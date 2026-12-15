/**
 * Characterization test of the WhatsApp recipients editor, written on the
 * single RecipientsListEditor.tsx before it moved to recipients/. It pins the
 * markup after every step, each onChange value, the tenant-scoped reads of
 * leads, clients and groups, and the legacy config migration.
 */
import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import "./recipientsSelectStub.test-fixture";
import {
  migrateLegacyRecipients,
  RecipientsListEditor,
  type Recipient,
} from "@/components/automations/RecipientsListEditor";
import { settle, walkEditor } from "./recipientsWalk.test-fixture";
import { calls, world } from "./recipientsWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("./recipientsWorld.test-fixture")).fakeSupabase,
}));

const FIELDS = [
  { key: "phone", label: "טלפון" },
  { key: "fb_phone_number", label: "טלפון פייסבוק" },
  { key: "group_name", label: "שם קבוצה" },
  { key: "chat_id", label: "צ'אט" },
  { key: "group_id", label: "מזהה" },
  { key: "GroupRef", label: "קבוצה" },
];

function Harness({
  tenantId,
  fields,
  start,
}: {
  tenantId?: string;
  fields: typeof FIELDS;
  start: Array<Recipient>;
}) {
  const [value, setValue] = useState(start);
  return (
    <RecipientsListEditor
      tenantId={tenantId}
      availableFields={fields}
      value={value}
      onChange={(next) => {
        calls.push(`change ${JSON.stringify(next)}`);
        setValue(next);
      }}
    />
  );
}

async function run(
  start: Array<Recipient>,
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
  const hash = createHash("sha256").update(JSON.stringify(steps)).digest("hex");
  return { hash, steps: steps.length, calls: [...calls] };
}

const LEGACY: Array<Record<string, unknown>> = [
  {},
  { recipients: [{ type: "group_lookup", group_id: "g" }] },
  { recipients: [], phone_mode: "manual", manual_phone: "050" },
  { phone_mode: "manual" },
  { phone_mode: "group_manual", manual_group_id: "120" },
  { phone_mode: "group_manual" },
  { phone_mode: "group_field" },
  { phone_mode: "group_field", group_id_field: "gid" },
  { phone_mode: "field", phone_field: "mobile" },
  { phone_mode: "field" },
  { phone_field: "alt_phone" },
  { recipients: "bad", phone_mode: "other" },
];

describe("RecipientsListEditor (characterization)", () => {
  it("migrates legacy configs", () => {
    expect(LEGACY.map((cfg) => migrateLegacyRecipients(cfg))).toMatchSnapshot();
    expect(
      migrateLegacyRecipients(null as unknown as Record<string, unknown>),
    ).toMatchSnapshot();
  });
  it("empty list, all fields", async () => {
    world.fail = false;
    expect(await run([])).toMatchSnapshot();
  });
  it("prefilled rows, no facebook fields", async () => {
    world.fail = false;
    const start: Array<Recipient> = [
      { type: "contact_lookup", entity: "client", id: "c2" },
      { type: "group_lookup", group_id: "1204@g.us" },
      { type: "phone_manual", phone: "0500000000" },
    ];
    expect(await run(start, FIELDS.slice(2))).toMatchSnapshot();
  });
  it("no fields, reads fail", async () => {
    world.fail = true;
    expect(
      await run([{ type: "group_manual", group_id: "x" }], []),
    ).toMatchSnapshot();
  });
  it("no tenant reads nothing", async () => {
    world.fail = false;
    expect(await run([], FIELDS, undefined)).toMatchSnapshot();
  });
});
