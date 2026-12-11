import { assertEquals } from "jsr:@std/assert@1";
import {
  type ManyChatSendContext,
  shouldLinkSubscriberToCrm,
} from "./context.ts";
import { isValidSubscriberId } from "../integration.ts";

function ctx(
  phoneField: string,
  contactPhone: string | null,
  recordPhone: string | null,
): ManyChatSendContext {
  return {
    supabase: null,
    apiKey: "k",
    tenantId: "t",
    phoneField,
    contactPhone,
    contactRecord: { id: "r", phone: recordPhone },
    contactType: "lead",
  };
}

Deno.test(
  "shouldLinkSubscriberToCrm skips a different phone_field destination",
  () => {
    assertEquals(shouldLinkSubscriberToCrm(ctx("", "0501", "0502")), true);
    assertEquals(
      shouldLinkSubscriberToCrm(
        ctx("client_phone", "+972-50-111-2222", "0501112222"),
      ),
      true,
    );
    assertEquals(
      shouldLinkSubscriberToCrm(
        ctx("client_phone", "0509998888", "0501112222"),
      ),
      false,
    );
    assertEquals(
      shouldLinkSubscriberToCrm(ctx("client_phone", null, "0501")),
      true,
    );
  },
);

Deno.test("isValidSubscriberId refuses sync markers", () => {
  assertEquals(isValidSubscriberId("123"), true);
  assertEquals(isValidSubscriberId("SYNC_CONFLICT"), false);
  assertEquals(isValidSubscriberId(null), false);
});
