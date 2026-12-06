/**
 * gmail-invoice-import: the 'gmail-invoice-import-daily' cron calls it with
 * the service-role key. For each enabled gmail_invoice_imports row it reads
 * the user's Gmail label of invoices, writes supplier_invoices rows with their
 * files in the supplier-invoices bucket, creates missing suppliers, and records
 * how the run went on the row. It reads Gmail only and sends nothing.
 */
import { z } from "npm:zod@3.25.76";
import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";
import { type DbClient, serviceClient } from "../_shared/supabase-clients.ts";
import { type ImportSetting, runMailbox } from "./run-mailbox.ts";

/** An optional user_id runs only that user's mailbox. */
const requestSchema = z.object({ user_id: z.string().uuid().optional() });

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return json(405, { error: "method_not_allowed" });
  }
  const serviceKeys = projectServiceRoleKeys((name) => Deno.env.get(name));
  if (
    !isGatewayServiceRoleRequest(req.headers.get("Authorization"), serviceKeys)
  ) {
    return json(401, { error: "unauthorized" });
  }
  const request = requestSchema.safeParse(await req.json().catch(() => ({})));
  if (!request.success) {
    console.warn(
      "[gmail-invoice-import] invalid request:",
      request.error.issues.map((issue) => issue.path.join(".")),
    );
    return json(400, { error: "invalid_request" });
  }

  try {
    const db = serviceClient();
    const settings = await enabledImports(db, request.data.user_id);
    const mailboxes = [];
    for (const setting of settings) {
      mailboxes.push({
        user_id: setting.user_id,
        ...(await runMailbox(db, setting)),
      });
    }
    return json(200, { mailboxes });
  } catch (error) {
    console.error("[gmail-invoice-import]", error);
    return json(500, { error: "import_failed" });
  }
});

/** The enabled import settings, or only the named user's. */
async function enabledImports(
  db: DbClient,
  userId: string | undefined,
): Promise<Array<ImportSetting>> {
  let query = db
    .from("gmail_invoice_imports")
    .select("user_id, tenant_id, label_name")
    .eq("enabled", true);
  if (userId) {
    query = query.eq("user_id", userId);
  }
  const { data, error } = await query;
  if (error) {
    throw new Error(`gmail_invoice_imports read failed: ${error.message}`);
  }

  return data;
}

/** A JSON response. */
function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
