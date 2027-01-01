import { assertEquals } from "jsr:@std/assert@1";
import { isOwnersOwnRequest } from "./send.ts";
import type { ProjectRoute } from "./route.ts";

Deno.test("isOwnersOwnRequest", async (t) => {
  const route = { owner_user_id: "owner" } as ProjectRoute;

  await t.step("counts the owner's private and app requests", () => {
    assertEquals(isOwnersOwnRequest({ userId: "owner", route }), true);
    assertEquals(isOwnersOwnRequest({ userId: "other", route }), false);
  });

  await t.step("counts a group message only when the owner wrote it", () => {
    const group = (role: "owner" | "team" | "client" | "unknown") =>
      isOwnersOwnRequest({ userId: "owner", route, groupSenderRole: role });
    assertEquals(group("owner"), true);
    assertEquals(group("team"), false);
    assertEquals(group("client"), false);
    assertEquals(group("unknown"), false);
  });

  await t.step("never counts work a group's run hands over", () => {
    const send = { userId: "owner", route, groupSenderRole: "owner" } as const;
    assertEquals(isOwnersOwnRequest({ ...send, groupRequestId: "id" }), false);
  });
});
