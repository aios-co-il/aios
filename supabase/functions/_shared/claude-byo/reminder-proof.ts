/**
 * Proof that a stored reminder is the one the person asked their own Claude for. It covers the
 * org, the person, the chat and the text, so a copied proof can only repeat that same reminder.
 */
import { hmacSha256Hex, timingSafeEqual } from "../security.ts";

/**
 * The surface and chat id of a reminder typed in the AIOS chat: the person's own phone, read again
 * from the org when the reminder is due (staff-alert/member-phone.ts).
 */
export const OWN_PHONE = "own_phone";

export type OwnReminder = {
  tenantId: string;
  userId: string;
  chatId: string;
  message: string;
};

/** The proof to store with the reminder. */
export async function signOwnReminder(reminder: OwnReminder): Promise<string> {
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  }
  const { tenantId, userId, chatId, message } = reminder;
  return await hmacSha256Hex(
    secret,
    JSON.stringify(["own-reminder", tenantId, userId, chatId, message]),
  );
}

/** Whether AIOS stored exactly this reminder. */
export async function isOwnReminder(
  reminder: OwnReminder,
  proof: unknown,
): Promise<boolean> {
  return (
    typeof proof === "string" &&
    timingSafeEqual(await signOwnReminder(reminder), proof)
  );
}
