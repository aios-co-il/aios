import { assert, assertEquals } from "jsr:@std/assert@1";
import { guardDb } from "../../_shared/client-send/fake-guard-db.ts";
import { approvalShortCode } from "../approvals/codes.ts";
import {
  approvalMessage,
  whatsAppApprovalNotifier,
} from "./approval-message.ts";
import { requesterPhone } from "./approver-phone.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const CAMPAIGNER = "33333333-3333-4333-8333-333333333333";

const queued = {
  tenantId: TENANT,
  approvalId: "f662dec5-0000-4000-8000-000000000000",
  userId: USER,
  caller: "claude",
  name: "send_message",
  args: { contact_type: "group", contact_id: "g1", message_text: "היי קרן" },
};

/** The requester's profile and campaigner rows, overridable per test. */
const db = (campaigner: Record<string, unknown> = {}, role = "owner") =>
  guardDb({
    tables: {
      user_roles: [{ user_id: USER, tenant_id: TENANT, role }],
      profiles: [{ id: USER, campaigner_id: CAMPAIGNER }],
      campaigners: [
        {
          id: CAMPAIGNER,
          tenant_id: TENANT,
          active: true,
          phone: "050-7677613",
          ...campaigner,
        },
      ],
    },
  }).db;

const env = (name: string) =>
  ({ SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "k" })[name];

Deno.test(
  "approvalMessage shows the tool, target, text and the approval code",
  () => {
    const text = approvalMessage(queued);
    assert(text.includes("send_message"));
    assert(text.includes("contact_type: group, contact_id: g1"));
    assert(text.includes("היי קרן"));
    assert(text.includes(`"כן ${approvalShortCode(queued.approvalId)}"`));
  },
);

Deno.test("approvalMessage cuts a long text", () => {
  const text = approvalMessage({
    ...queued,
    args: { message_text: "א".repeat(2000) },
  });
  assert(text.includes(`${"א".repeat(1200)}…`));
  assert(!text.includes("א".repeat(1201)));
});

Deno.test(
  "requesterPhone is the requester's own active campaigner in this tenant",
  async () => {
    assertEquals(await requesterPhone(db(), queued), "0507677613");
    assertEquals(await requesterPhone(db({ active: false }), queued), null);
    assertEquals(
      await requesterPhone(
        db({ tenant_id: "44444444-4444-4444-8444-444444444444" }),
        queued,
      ),
      null,
    );
    assertEquals(await requesterPhone(db({ phone: null }), queued), null);
    assertEquals(
      await requesterPhone(db({}, "member"), queued),
      null,
      "a requester who may not approve a send gets no notice",
    );
  },
);

Deno.test("whatsAppApprovalNotifier", async (t) => {
  await t.step(
    "sends to the requester's number and needs sent: true",
    async () => {
      const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
      const notify = (body: unknown, status = 200) =>
        whatsAppApprovalNotifier(env, (url, init) => {
          calls.push({
            url: String(url),
            body: JSON.parse(String(init?.body)),
          });
          return Promise.resolve(
            new Response(JSON.stringify(body), { status }),
          );
        });
      assertEquals(await notify({ sent: true })(db(), queued), true);
      assertEquals(calls[0].url, "https://x.test/functions/v1/claude-notify");
      assertEquals(
        [calls[0].body.tenant_id, calls[0].body.chat_id],
        [TENANT, "0507677613"],
      );
      assertEquals(
        await notify({ sent: false, status: "no_line" })(db(), queued),
        false,
      );
      assertEquals(await notify({ error: "x" }, 500)(db(), queued), false);
    },
  );

  await t.step(
    "never throws and sends nothing without a number or config",
    async () => {
      const refuse = () => {
        throw new Error("must not be called");
      };
      assertEquals(
        await whatsAppApprovalNotifier(env, () =>
          Promise.reject(new Error("down")),
        )(db(), queued),
        false,
      );
      assertEquals(
        await whatsAppApprovalNotifier(env, refuse)(
          db({ active: false }),
          queued,
        ),
        false,
      );
      assertEquals(
        await whatsAppApprovalNotifier(() => undefined, refuse)(db(), queued),
        false,
      );
    },
  );

  await t.step("gives up at the deadline, lookups included", async () => {
    const stalled = {
      from: () => ({
        select: () => ({ eq: () => ({ eq: () => new Promise(() => {}) }) }),
      }),
    } as unknown as Parameters<ReturnType<typeof whatsAppApprovalNotifier>>[0];
    const started = Date.now();
    assertEquals(
      await whatsAppApprovalNotifier(env, fetch, 50)(stalled, queued),
      false,
    );
    assert(Date.now() - started < 1000);
  });

  await t.step(
    "sends nothing when a lookup ends after the deadline",
    async () => {
      let fetched = false;
      const slow = db();
      const from = slow.from.bind(slow);
      const delayed = {
        from: (table: string) =>
          table === "user_roles"
            ? {
                select: () => ({
                  eq: () => ({
                    eq: () =>
                      new Promise((resolve) =>
                        setTimeout(
                          () =>
                            resolve({ data: [{ role: "owner" }], error: null }),
                          80,
                        ),
                      ),
                  }),
                }),
              }
            : from(table as never),
      } as unknown as Parameters<
        ReturnType<typeof whatsAppApprovalNotifier>
      >[0];
      const result = await whatsAppApprovalNotifier(
        env,
        () => {
          fetched = true;
          return Promise.resolve(new Response('{"sent":true}'));
        },
        30,
      )(delayed, queued);
      assertEquals(result, false);
      await new Promise((resolve) => setTimeout(resolve, 150));
      assertEquals(fetched, false);
    },
  );

  await t.step("logs no timeout after a notice that was sent", async () => {
    const warnings: Array<unknown> = [];
    const warn = console.warn;
    console.warn = (...args: Array<unknown>) => void warnings.push(args);
    try {
      const sent = await whatsAppApprovalNotifier(
        env,
        () => Promise.resolve(new Response('{"sent":true}')),
        30,
      )(db(), queued);
      assertEquals(sent, true);
      await new Promise((resolve) => setTimeout(resolve, 80));
    } finally {
      console.warn = warn;
    }
    assertEquals(warnings, []);
  });
});

Deno.test("the approval request lists the files that would be sent", () => {
  const files = ["https://cdn.test/offer.pdf"];
  const text = approvalMessage({ ...queued, args: { ...queued.args, files } });
  assert(text.includes("📎 https://cdn.test/offer.pdf"));
});
