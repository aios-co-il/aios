import { mediaKeys, requireKey } from "../_shared/org-keys/media-keys.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { askOpenAi } from "./ask-openai.ts";
import { callerUserId } from "./caller.ts";
import { corsHeaders, jsonResponse } from "./http.ts";
import { extractedUpdate, saveExtraction } from "./invoice-update.ts";
import { readInvoiceFile } from "./invoice-file.ts";

/** Reads an uploaded invoice with AI and stores the fields on its `invoice_uploads` row. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Only a member of the invoice's tenant (or a super admin) may have it read.
    const userId = await callerUserId(req);
    if (!userId) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const { invoice_id } = await req.json();
    if (!invoice_id) {
      throw new Error("invoice_id required");
    }

    const admin = serviceClient();
    const { row, dataUrl } = await readInvoiceFile(admin, invoice_id, userId);
    const openaiKey = requireKey(
      await mediaKeys(admin, row.tenant_id),
      "OpenAI",
    );
    const answer = await askOpenAi(openaiKey, dataUrl);
    if (!answer.ok) {
      await markFailed(admin, invoice_id, answer.status);
      const status =
        answer.status === 429 || answer.status === 402 ? answer.status : 500;
      return jsonResponse({ error: answer.text }, status);
    }

    const update = await extractedUpdate(
      admin,
      row.tenant_id,
      answer.extracted,
    );
    await saveExtraction(admin, invoice_id, update);
    return jsonResponse({ success: true, extracted: answer.extracted });
  } catch (e: unknown) {
    console.error(e);
    return jsonResponse({ error: errorMessage(e) || "unknown" }, 500);
  }
}

/** Marks the invoice failed with the AI status; the write is not checked, as before the split. */
async function markFailed(
  admin: ReturnType<typeof serviceClient>,
  invoiceId: string,
  status: number,
) {
  await admin
    .from("invoice_uploads")
    .update({ status: "failed", error_message: `AI ${status}` })
    .eq("id", invoiceId);
}

/** The `message` of a thrown error or Supabase error object, if it has one. */
function errorMessage(e: unknown): string | undefined {
  if (typeof e === "object" && e !== null && "message" in e) {
    return typeof e.message === "string" ? e.message : undefined;
  }
  return undefined;
}
