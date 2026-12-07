/**
 * supplier-invoice-intake: the daily Claude task reads new messages under the
 * Gmail label of invoices through Claude's Gmail connector and posts them here
 * with their files. Each message becomes supplier_invoices rows of the tenant
 * this endpoint is configured for, with the files in the supplier-invoices
 * bucket; missing suppliers are created. A message already imported is
 * skipped. Nothing is sent outside AIOS.
 *
 * Auth: header x-intake-secret equal to SUPPLIER_INVOICE_INTAKE_SECRET
 * (intake-auth.ts).
 * Tenant: SUPPLIER_INVOICE_INTAKE_TENANT_ID.
 */
import { serviceClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";
import { extractInvoice } from "./extract.ts";
import { importMailbox } from "./import-mailbox.ts";
import { checkIntakeSecret } from "./intake-auth.ts";
import {
  buildMessage,
  type IntakeMessage,
  intakeRequestSchema,
} from "./intake-request.ts";
import { tenantInvoiceStore } from "./invoice-store.ts";
import type { MailboxResult } from "./mailbox-types.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return json(405, { error: "method_not_allowed" });
  }
  const auth = checkIntakeSecret(
    Deno.env.get("SUPPLIER_INVOICE_INTAKE_SECRET"),
    req.headers.get("x-intake-secret"),
  );
  if (auth !== "ok") {
    console.warn("[supplier-invoice-intake] refused:", auth);
    return json(401, { error: "unauthorized" });
  }
  const tenantId = asUuidOrNull(
    Deno.env.get("SUPPLIER_INVOICE_INTAKE_TENANT_ID"),
  );
  if (!tenantId) {
    console.error(
      "[supplier-invoice-intake] SUPPLIER_INVOICE_INTAKE_TENANT_ID is not set",
    );
    return json(500, { error: "not_configured" });
  }
  const request = intakeRequestSchema.safeParse(
    await req.json().catch(() => null),
  );
  if (!request.success) {
    console.warn(
      "[supplier-invoice-intake] invalid request:",
      request.error.issues.map((issue) => issue.path.join(".")),
    );
    return json(400, { error: "invalid_request" });
  }

  try {
    return json(200, await importMessages(tenantId, request.data.messages));
  } catch (error) {
    console.error("[supplier-invoice-intake]", error);
    return json(500, { error: "import_failed" });
  }
});

/** Imports the sent messages into the tenant through the same pipeline the Gmail import used. */
function importMessages(
  tenantId: string,
  messages: Array<IntakeMessage>,
): Promise<MailboxResult> {
  const built = new Map(
    messages.map((input) => [input.message_id, buildMessage(input)]),
  );

  return importMailbox({
    tenantId,
    listMessageIds: async () => [...built.keys()],
    getMessage: async (messageId) => sentMessage(built, messageId).message,
    downloadAttachment: async (messageId, partId) => {
      const bytes = sentMessage(built, messageId).files.get(partId);
      if (!bytes) {
        throw new Error("file not sent");
      }
      return bytes;
    },
    extract: extractInvoice,
    store: tenantInvoiceStore(serviceClient(), tenantId),
  });
}

/** A message of this call by id. */
function sentMessage(
  built: Map<string, ReturnType<typeof buildMessage>>,
  messageId: string,
) {
  const found = built.get(messageId);
  if (!found) {
    throw new Error("message not sent");
  }
  return found;
}

/** A JSON response. */
function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
