import { assertStrictEquals } from "jsr:@std/assert@1";
import { resolveChatScope } from "./resolve.ts";
import { CA, DAVID, GA, base, role, world } from "./test-fixtures.ts";

Deno.test("resolveChatScope in a WhatsApp group, for an owner", async (t) => {
  await t.step("owner keeps every chat in a staff group", async () => {
    const scope = await resolveChatScope(
      world({ user_roles: [role(DAVID, "owner")] }).db,
      {
        ...base,
        userId: DAVID,
        callerCampaignerId: null,
        waNotify: { chat_id: "999@g.us", is_group: true },
      },
    );
    assertStrictEquals(scope.mode, "full");
  });

  await t.step(
    "owner in a client's group reads that group only, since the client reads the reply",
    async () => {
      const rpcs = {
        chat_allowed_connection_user_ids: () => [DAVID],
        whatsapp_group_client_ids: () => [CA],
      };
      const scope = await resolveChatScope(
        world({ user_roles: [role(DAVID, "owner")] }, rpcs).db,
        {
          ...base,
          userId: DAVID,
          callerCampaignerId: null,
          waNotify: { chat_id: "120363-a@g.us", is_group: true },
        },
      );
      assertStrictEquals(scope.mode, "group");
      assertStrictEquals(scope.groupId, GA);

      // A failed client lookup counts as a client's group.
      const failed = await resolveChatScope(
        world({ user_roles: [role(DAVID, "owner")] }).db,
        {
          ...base,
          userId: DAVID,
          callerCampaignerId: null,
          waNotify: { chat_id: "120363-a@g.us", is_group: true },
        },
      );
      assertStrictEquals(failed.mode, "group");
    },
  );
});
