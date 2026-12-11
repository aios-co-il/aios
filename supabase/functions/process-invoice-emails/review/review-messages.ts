import type { CallerClient } from "../auth.ts";
import { reviewMessage } from "./review-message.ts";
import type { ReviewRow, Supplier } from "./types.ts";

/**
 * Suggests invoice rows for each message in order. A failing message becomes
 * an error row and does not stop the next one; nothing is stored.
 */
export async function reviewMessages(
  anonClient: CallerClient,
  accessToken: string,
  tenantId: string,
  messageIds: Array<string>,
): Promise<Array<ReviewRow>> {
  const suppliers = await readSuppliers(anonClient, tenantId);
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  const results: Array<ReviewRow> = [];

  for (const messageId of messageIds) {
    try {
      results.push(
        ...(await reviewMessage(messageId, accessToken, suppliers, openAiKey)),
      );
    } catch (msgErr) {
      console.error("Message processing error:", msgErr);
      results.push({ messageId, error: String(msgErr) });
    }
  }

  return results;
}

/** Suppliers are read as the user, so only a tenant they may see is matched. */
async function readSuppliers(
  anonClient: CallerClient,
  tenantId: string,
): Promise<Array<Supplier>> {
  const { data: suppliers, error: suppliersError } = await anonClient
    .from("suppliers")
    .select("id, name, email")
    .eq("tenant_id", tenantId);
  if (suppliersError) {
    throw new Error(`suppliers read failed: ${suppliersError.message}`);
  }
  return suppliers ?? [];
}
