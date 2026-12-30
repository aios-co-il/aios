import { authenticate } from "./auth.ts";
import { corsHeaders, jsonResponse } from "./http.ts";
import { invoiceRequestSchema } from "./request.ts";
import { invoiceReaderKey } from "./review/reader-key.ts";
import { reviewMessages } from "./review/review-messages.ts";
import { storeInvoiceFiles } from "./store-files.ts";

/**
 * Reviews the chosen Gmail messages and suggests invoice rows, or, with
 * `action: "store"`, stores the attachments of the rows the user saved.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { anonClient, accessToken, userId } = await authenticate(req);
    const request = await readRequest(req);
    const { tenantId } = request;

    // Files are stored as the user, so storage rules decide who may upload where.
    if ("files" in request) {
      const results = await storeInvoiceFiles(
        anonClient.storage.from("supplier-invoices"),
        accessToken,
        tenantId,
        request.files,
      );

      return jsonResponse({ results });
    }

    const results = await reviewMessages(
      anonClient,
      accessToken,
      tenantId,
      request.messageIds,
      await invoiceReaderKey(tenantId, userId),
    );
    return jsonResponse({ results });
  } catch (e) {
    console.error("process-invoice-emails error:", e);
    return jsonResponse(
      { error: e instanceof Error ? e.message : "Unknown error" },
      500,
    );
  }
}

/** The validated body; a bad one logs only the failing field names. */
async function readRequest(req: Request) {
  const request = invoiceRequestSchema.safeParse(await req.json());
  if (!request.success) {
    console.warn(
      "process-invoice-emails: invalid request fields:",
      request.error.issues.map((issue) => issue.path.join(".")),
    );
    throw new Error("Missing messageIds or tenantId");
  }
  return request.data;
}
