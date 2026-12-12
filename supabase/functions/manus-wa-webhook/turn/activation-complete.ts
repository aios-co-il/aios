import { isUsableLidKey } from "../../_shared/carmen-private-routing.ts";
import { ok } from "../payload/respond.ts";
import type { Contact } from "./contact.ts";
import type { ManusLine } from "./context.ts";

/** The pending activation a message answered. */
export type PendingActivation = { id: string; phone: string | null };

/** Maps the sender's LID to the activated phone, marks it verified and confirms. */
export async function completeActivation(
  { supabase, integ, tenantId, connectionUserId }: ManusLine,
  contact: Contact,
  hit: PendingActivation,
): Promise<Response> {
  const lidDigits =
    contact.inboundLidDigits || contact.counterpartPhone.replace(/\D/g, "");
  const realPhone = String(hit.phone).replace(/\D/g, "");
  if (isUsableLidKey(lidDigits)) {
    await supabase.from("wa_lid_map").upsert(
      {
        lid: lidDigits,
        phone: realPhone,
        connection_user_id: connectionUserId,
        source: "activation",
      },
      { onConflict: "lid" },
    );
  }
  await supabase
    .from("wa_pending_activations")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
      completed_lid: lidDigits,
    })
    .eq("id", hit.id);
  await supabase
    .from("carmen_whatsapp_identities")
    .update({
      verified_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId)
    .eq("phone", realPhone)
    .eq("status", "approved");
  console.log("[manus-wa] activation completed — LID mapped", {
    lid: lidDigits,
    phone: realPhone,
  });
  // Confirm to the user through the standard send path (to the real phone).
  fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/send-manus-wa-message`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
    },
    body: JSON.stringify({
      integrationId: integ.id,
      tenantId,
      phoneNumber: realPhone,
      senderUserId: connectionUserId,
      message:
        'מעולה, זיהיתי אותך ✅ מעכשיו אפשר לדבר איתי — פשוט תתחיל הודעה במילה "כרמן".',
    }),
  }).catch((e) =>
    console.error("[manus-wa] activation confirm send failed:", e?.message),
  );
  return ok({ received: true, activation: "completed" });
}
