// Characterization of meta-whatsapp-warm's campaigns: audience, create,
// confirm, dispatch, pause, retry and reads. Each response and every request
// is pinned in a snapshot, so a move-only refactor must leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { act, CAMPAIGN, line, OWNER } from "./index.test-fixture.ts";
import {
  counted,
  external,
  rest,
  Status,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const CONFIRM = "אני מאשר שליחת חימום";
const CHATS = rest("GET", "chat_messages", [
  { sender_phone: "0521111111", sender_name: "Dana", client_id: "cl-1" },
  { sender_phone: "972521111111@c.us", sender_name: "Dup" },
  { sender_phone: "00972522222222", lead_id: "ld-1" },
  { sender_phone: "972523333333", sender_name: null },
  { sender_phone: null },
]);
const OPTED = rest("GET", "wa_warm_opt_ins", [{ phone: "0523333333" }]);

/** The campaign row in `status`. */
function campaign(status: string, extra: Record<string, unknown> = {}): Route {
  return rest("GET", "wa_warm_campaigns", [
    {
      id: CAMPAIGN,
      status,
      daily_cap: 3,
      throttle_min_seconds: 25,
      throttle_max_seconds: 45,
      optin_template_name: "lead_optin_confirm_he",
      optin_template_language: "he",
      started_at: null,
      ...extra,
    },
  ]);
}

/** Recipient rows the status refresh reads. */
const STATUSES = rest(
  "GET",
  "wa_warm_recipients",
  [{ status: "sent" }, { status: "failed" }, { status: "sent" }],
  (c) => c.url.includes("select=status&"),
);

Deno.test("meta-whatsapp-warm audience and create", async (t) => {
  await t.step("previews prior chats minus opted-in phones", async () => {
    await assertSnapshot(t, await act("preview_audience", {}, [CHATS, OPTED]));
  });

  await t.step("previews a manual list", async () => {
    await assertSnapshot(
      t,
      await act("preview_audience", {
        audience_source: "manual",
        manual_phones: ["052-444-4444", "123", "0524444444", 972525555555],
      }),
    );
  });

  await t.step("refuses an empty audience", async () => {
    await assertSnapshot(
      t,
      await act("create_campaign", { audience_source: "clients_with_phone" }),
    );
  });

  await t.step("lets only the owner create", async () => {
    await assertSnapshot(
      t,
      await act("create_campaign", {}, [
        line({ user_id: OWNER, connection_visibility: "org" }),
      ]),
    );
  });

  await t.step("freezes the clients audience in a draft", async () => {
    await assertSnapshot(
      t,
      await act(
        "create_campaign",
        {
          audience_source: "clients_with_phone",
          name: "  ",
          throttle_min_seconds: 5,
          throttle_max_seconds: "x",
          daily_cap: 500,
        },
        [
          rest("GET", "clients", [
            { id: "cl-1", name: "Acme", phone: "0526666666" },
            { id: "cl-2", name: "NoPhone", phone: "" },
          ]),
          rest("POST", "wa_warm_campaigns", [
            { id: CAMPAIGN, status: "draft" },
          ]),
        ],
      ),
    );
  });
});

Deno.test("meta-whatsapp-warm confirm", async (t) => {
  await t.step("needs the campaign", async () => {
    await assertSnapshot(t, await act("confirm_and_launch"));
  });

  await t.step("needs the exact phrase", async () => {
    await assertSnapshot(
      t,
      await act("confirm_and_launch", {
        campaign_id: CAMPAIGN,
        confirm_phrase: "כן",
      }),
    );
  });

  const confirm = {
    campaign_id: CAMPAIGN,
    confirm_phrase: ` ${CONFIRM} `,
    confirm_count: 2,
  };

  await t.step("refuses a missing campaign", async () => {
    await assertSnapshot(t, await act("confirm_and_launch", confirm));
  });

  await t.step("refuses a completed campaign", async () => {
    await assertSnapshot(
      t,
      await act("confirm_and_launch", confirm, [campaign("completed")]),
    );
  });

  await t.step("refuses a wrong count", async () => {
    await assertSnapshot(
      t,
      await act("confirm_and_launch", confirm, [
        campaign("draft"),
        rest("HEAD", "wa_warm_recipients", counted(5)),
      ]),
    );
  });

  await t.step("launches a paused campaign", async () => {
    await assertSnapshot(
      t,
      await act("confirm_and_launch", confirm, [
        campaign("paused", { started_at: "2026-01-01T00:00:00Z" }),
        rest("HEAD", "wa_warm_recipients", counted(2)),
      ]),
    );
  });
});

Deno.test("meta-whatsapp-warm dispatch", async (t) => {
  const batch = { campaign_id: CAMPAIGN, batch_size: 4 };

  await t.step("refuses a campaign that is not running", async () => {
    await assertSnapshot(
      t,
      await act("dispatch_batch", batch, [campaign("draft")]),
    );
  });

  await t.step("stops at the daily cap", async () => {
    await assertSnapshot(
      t,
      await act("dispatch_batch", batch, [
        campaign("running"),
        rest("HEAD", "wa_warm_recipients", counted(3)),
      ]),
    );
  });

  await t.step("completes a campaign with nothing pending", async () => {
    await assertSnapshot(
      t,
      await act("dispatch_batch", batch, [
        campaign("running"),
        rest("HEAD", "wa_warm_recipients", counted(0)),
        STATUSES,
      ]),
    );
  });

  await t.step("sends one batch and records each result", async () => {
    await assertSnapshot(
      t,
      await act("dispatch_batch", batch, [
        campaign("running", { daily_cap: 10 }),
        rest("HEAD", "wa_warm_recipients", counted(1)),
        STATUSES,
        rest("GET", "wa_warm_recipients", [
          {
            id: "r1",
            phone: "972521111111",
            entity_type: "client",
            entity_id: "cl-1",
            attempts: 0,
          },
          {
            id: "r2",
            phone: "972522222222",
            entity_type: "lead",
            entity_id: "ld-1",
            attempts: 2,
          },
        ]),
        (call) =>
          call.url.includes("send-meta-whatsapp-message")
            ? (call.body as { phoneNumber: string }).phoneNumber ===
              "972521111111"
              ? { success: true, messageId: "wamid.OUT1" }
              : new Status(400, { error: "131049 engagement" })
            : undefined,
      ]),
    );
  });
});

Deno.test("meta-whatsapp-warm campaign control and reads", async (t) => {
  await t.step("pauses a running campaign", async () => {
    await assertSnapshot(
      t,
      await act("pause_campaign", { campaign_id: CAMPAIGN }),
    );
  });

  await t.step("requeues only retryable failures", async () => {
    await assertSnapshot(
      t,
      await act("retry_failed", { campaign_id: CAMPAIGN }, [
        rest(
          "GET",
          "wa_warm_recipients",
          [
            { id: "r1", error: "HTTP 500" },
            { id: "r2", error: "(#131049) engagement" },
            { id: "r3", error: null },
          ],
          (c) => c.url.includes("status=eq.failed"),
        ),
        STATUSES,
      ]),
    );
  });

  await t.step("lists the line's campaigns", async () => {
    await assertSnapshot(
      t,
      await act("list_campaigns", {}, [
        rest("GET", "wa_warm_campaigns", [{ id: CAMPAIGN }]),
      ]),
    );
  });

  await t.step("reads a campaign with its recipients", async () => {
    await assertSnapshot(
      t,
      await act("get_campaign", { campaign_id: CAMPAIGN }, [
        campaign("running"),
        rest("GET", "wa_warm_recipients", [{ id: "r1", status: "sent" }]),
      ]),
    );
  });

  await t.step("refuses a missing campaign", async () => {
    await assertSnapshot(
      t,
      await act("get_campaign", { campaign_id: CAMPAIGN }),
    );
  });
});
