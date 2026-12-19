import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { approvalShortCode } from "../../_shared/carmen/approvals/codes.ts";
import { fakeDb } from "../../_shared/carmen/approvals/test-db.ts";
import type { BriefRun } from "../brief/send.ts";
import type { Recipient } from "../findings/types.ts";
import { composeApprovalBundle } from "./compose.ts";
import { bundleEnabled, sendApprovalBundleIfDue } from "./send.ts";

const TENANT = "tenant-1";
const DAVID = "user-david";
const ANNA = "user-anna";
const AT_9 = new Date("2026-12-20T07:05:00Z"); // Sunday 09:05 in Israel
const SEND_ROW = {
  id: "a1b2c3d4-0000-4000-8000-000000000001",
  title: "עדכון שבועי ללקוח בילבי",
  description: 'לשליחה לקבוצה "בילבי":\nשלום בילבי\nהוצאה: 100 ₪',
  tool_name: "send_message",
  requested_by: null,
};
const OWN_ROW = {
  id: "0f0e0d0c-0000-4000-8000-000000000002",
  title: "יעד דופק",
  description: null,
  tool_name: "set_pulse_target",
  requested_by: ANNA,
};

function person(userId: string, name: string): Recipient {
  return {
    key: `user:${userId}`,
    user_id: userId,
    name,
    phone: "972500000000",
    role: "manager",
  } as Recipient;
}

function setup(rules: unknown, roles: Record<string, string>) {
  const ok = (data: unknown) => ({ data, error: null });
  const { client } = fakeDb({
    agent_approval_queue: [ok([SEND_ROW, OWN_ROW])],
    user_roles: Object.values(roles).map((role) =>
      ok([{ role, tenant_id: TENANT }]),
    ),
    tenant_users: Object.values(roles).map(() => ok([])),
  });
  const sent: Array<{ phone: string; message: string }> = [];
  const claims: Array<string> = [];
  const deps = {
    db: client as never,
    state: {
      loadRules: () => Promise.resolve(rules),
      claimSlot: (_t: string, key: string) => {
        claims.push(key);
        return Promise.resolve(true);
      },
    } as never,
    send: (input: { phone: string; message: string }) => {
      sent.push(input);
      return Promise.resolve({ status: "sent" } as never);
    },
  };
  const run = (now: Date) =>
    ({
      tenantId: TENANT,
      now,
      dryRun: false,
      recipients: () =>
        Promise.resolve(Object.keys(roles).map((id) => person(id, id))),
      budget: { hasTime: () => true },
      settingsChanged: () => Promise.resolve(false),
    }) as unknown as BriefRun;
  return { deps, run, sent, claims };
}

Deno.test("bundleEnabled needs manager.approval_bundle true", () => {
  assertEquals(bundleEnabled({ manager: { approval_bundle: true } }), true);
  assertEquals(bundleEnabled({ manager: { approval_bundle: "yes" } }), false);
  assertEquals(bundleEnabled({ manager: {} }), false);
  assertEquals(bundleEnabled(null), false);
});

Deno.test(
  "composeApprovalBundle lists codes, a one-line preview and how to answer",
  () => {
    const text = composeApprovalBundle([SEND_ROW], [SEND_ROW, OWN_ROW]);
    assertStringIncludes(text, "חבילת אישורים: 1 בקשות מחכות לך.");
    assertStringIncludes(
      text,
      `קוד ${approvalShortCode(SEND_ROW.id)}: עדכון שבועי ללקוח בילבי`,
    );
    assertStringIncludes(
      text,
      'פרטים: לשליחה לקבוצה "בילבי": / שלום בילבי / הוצאה: 100 ₪',
    );
    assertStringIncludes(text, '"כן 1234"');
  },
);

Deno.test(
  "each recipient gets only what they may approve, once per slot",
  async () => {
    const { deps, run, sent, claims } = setup(
      { manager: { approval_bundle: true } },
      {
        [DAVID]: "owner",
        [ANNA]: "campaigner",
      },
    );
    const report = await sendApprovalBundleIfDue(deps, run(AT_9));
    assertEquals(
      report?.sent.map((s) => [s.key, s.count]),
      [
        [`user:${DAVID}`, 2],
        [`user:${ANNA}`, 1],
      ],
    );
    assertEquals(claims, [`bundle:user:${DAVID}`, `bundle:user:${ANNA}`]);
    assertEquals(sent[1].message.includes("עדכון שבועי"), false);
  },
);

Deno.test(
  "nothing is sent outside a slot or when the bundle is off",
  async () => {
    const off = setup({ manager: {} }, { [DAVID]: "owner" });
    assertEquals(await sendApprovalBundleIfDue(off.deps, off.run(AT_9)), null);
    const late = setup(
      { manager: { approval_bundle: true } },
      { [DAVID]: "owner" },
    );
    const noon = new Date("2026-12-20T10:00:00Z");
    assertEquals(
      await sendApprovalBundleIfDue(late.deps, late.run(noon)),
      null,
    );
    assertEquals(late.sent.length + off.sent.length, 0);
  },
);
