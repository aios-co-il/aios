import { assertEquals } from "jsr:@std/assert@1";
import { mayRouteToProject, projectCallerOf } from "./authorize.ts";
import type { ProjectRoute } from "../../_shared/project-routes/route.ts";
import type { CarmenWaNotify } from "../../_shared/carmen-session-identity.ts";

const ROUTE: ProjectRoute = {
  id: "route",
  tenant_id: "tenant",
  owner_user_id: "david",
  trigger_word: "PA",
  aliases: [],
  label: "PA",
  description: null,
  cloud_session_id: "session_abc",
  allowed_phones: ["052-1234567"],
  emoji: null,
  is_default: false,
  engine: "claude",
};

/** A WhatsApp origin as the webhook sends it. */
function chat(isGroup = false): CarmenWaNotify {
  return {
    surface: "whatsapp",
    tenant_id: "tenant",
    automation_id: null,
    connection_user_id: "line-owner",
    chat_id: isGroup ? "120363@g.us" : "972521234567@c.us",
    phone_number: "972521234567",
    is_group: isGroup,
  };
}

Deno.test("mayRouteToProject", async (t) => {
  await t.step("lets the owner in from their own app chat", () => {
    assertEquals(
      mayRouteToProject(ROUTE, { channel: "app", userId: "david" }),
      true,
    );
  });

  await t.step("refuses any other user in the app", () => {
    assertEquals(
      mayRouteToProject(ROUTE, { channel: "app", userId: "dana" }),
      false,
    );
    assertEquals(
      mayRouteToProject(ROUTE, { channel: "app", userId: null }),
      false,
    );
  });

  await t.step(
    "lets the owner in on WhatsApp only from a listed phone, in a private chat",
    () => {
      /** The owner on WhatsApp from this phone. */
      function whatsapp(phone: string, isGroup = false) {
        return {
          channel: "whatsapp" as const,
          userId: "david",
          phone,
          isGroup,
        };
      }
      assertEquals(
        mayRouteToProject(ROUTE, whatsapp("+972 52-123-4567")),
        true,
      );
      assertEquals(mayRouteToProject(ROUTE, whatsapp("972529999999")), false);
      assertEquals(mayRouteToProject(ROUTE, whatsapp("4567")), false);
      assertEquals(
        mayRouteToProject(ROUTE, whatsapp("972521234567", true)),
        false,
      );
    },
  );

  await t.step("refuses WhatsApp when the route lists no phone", () => {
    assertEquals(
      mayRouteToProject(
        { ...ROUTE, allowed_phones: [] },
        {
          channel: "whatsapp",
          userId: "david",
          phone: "972521234567",
          isGroup: false,
        },
      ),
      false,
    );
  });
});

Deno.test("projectCallerOf", async (t) => {
  const base = {
    appChatUser: false,
    surface: "whatsapp",
    waNotify: chat(),
    callerCampaignerId: "campaigner",
    callerUserId: "david",
    callerPhone: "972521234567",
  };

  await t.step("reads a signed-in app turn as the app channel", () => {
    assertEquals(
      projectCallerOf({ ...base, appChatUser: true, surface: "internal_chat" })
        ?.channel,
      "app",
    );
  });

  await t.step(
    "reads a WhatsApp turn only when the sender's phone resolved to a person",
    () => {
      assertEquals(projectCallerOf(base)?.channel, "whatsapp");
      assertEquals(
        projectCallerOf({ ...base, callerCampaignerId: null }),
        null,
      );
    },
  );

  await t.step("never reads an automation or task turn as a caller", () => {
    assertEquals(
      projectCallerOf({ ...base, surface: "task", waNotify: null }),
      null,
    );
  });
});
