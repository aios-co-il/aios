import { assertEquals } from "jsr:@std/assert@1";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeListPhoneRings } from "./list-phone-rings.ts";
import { NO_USER } from "./phone-ring-state.ts";
import { ringUserId } from "./phone-ring-user.ts";
import { USER } from "./phone-rings.test-fixture.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OWN = "972501234567";
const STRANGER = "972509999999";

/** The acting user is a member whose campaigner row, or phone set by an admin, is `OWN`. */
function turn(
  caller: { callerPhone?: string | null; surface?: string },
  phoneFrom: "campaigner" | "admin" = "campaigner",
) {
  const campaigner = phoneFrom === "campaigner";
  return executorClient(
    (request: Request) => {
      const table = new URL(request.url).pathname.split("/").at(-1);
      const single = request.headers.get("accept")?.includes("vnd.pgrst");
      const rows: Record<string, Array<unknown>> = {
        campaigners: campaigner
          ? [{ id: "camp1", tenant_id: TENANT, full_name: "א", phone: OWN }]
          : [],
        tenant_users: [{ user_id: USER, role: "campaigner" }],
        profiles: campaigner
          ? [{ id: USER, full_name: "א", campaigner_id: "camp1" }]
          : [],
        tenant_member_phones: campaigner ? [] : [{ phone: OWN }],
      };
      const found = rows[table ?? ""] ?? [];
      return single ? found[0] : found;
    },
    200,
    { tenantId: TENANT, actorUserId: USER, ...caller },
  );
}

Deno.test(
  "a signed-in turn with no WhatsApp sender rings its user",
  async () => {
    const fixture = turn({ callerPhone: null, surface: "internal_chat" });
    assertEquals(await ringUserId(fixture.context), USER);
    assertEquals(fixture.calls.length, 0);
  },
);

Deno.test(
  "a WhatsApp sender rings only when the phone is the member's own",
  async () => {
    for (const source of ["campaigner", "admin"] as const) {
      const own = turn(
        { callerPhone: "050-1234567", surface: "whatsapp" },
        source,
      );
      assertEquals(await ringUserId(own.context), USER);
      const other = turn(
        { callerPhone: STRANGER, surface: "whatsapp" },
        source,
      );
      assertEquals(await ringUserId(other.context), null);
    }
    const unknown = turn({ callerPhone: null, surface: "whatsapp" });
    assertEquals(await ringUserId(unknown.context), null);
  },
);

Deno.test(
  "a stranger on the owner's line can't read the owner's rings",
  async () => {
    const fixture = turn({ callerPhone: STRANGER, surface: "whatsapp" });
    assertEquals(await executeListPhoneRings({}, fixture.context), {
      error: NO_USER,
    });
    assertEquals(
      fixture.calls.some((call) => call.url.includes("phone_ring_state")),
      false,
    );
  },
);
