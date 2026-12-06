import { downloadAttachment } from "../_shared/gmail-invoices/gmail-attachments.ts";
import {
  gmailAccessToken,
  gmailTokenSaver,
} from "../_shared/gmail-invoices/gmail-token.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { extractInvoice } from "./extract.ts";
import {
  findLabelId,
  getMessage,
  listLabelMessageIds,
} from "./gmail-messages.ts";
import { importMailbox } from "./import-mailbox.ts";
import { tenantInvoiceStore } from "./invoice-store.ts";
import type { MailboxResult } from "./mailbox-types.ts";

/** An enabled gmail_invoice_imports row. */
export type ImportSetting = {
  user_id: string;
  tenant_id: string;
  label_name: string;
};

/** How far back a run looks for labelled messages that have no row yet. */
const LOOKBACK_DAYS = 30;

/** Message ids a run lists per mailbox before skipping the imported ones. */
const LIST_LIMIT = 300;

/** Imports one mailbox and records the outcome on its setting row; one failed mailbox does not stop the rest. */
export async function runMailbox(
  db: DbClient,
  setting: ImportSetting,
): Promise<MailboxResult | { error: string }> {
  const startedAt = new Date().toISOString();
  try {
    const result = await importSettingMailbox(db, setting);
    await recordRun(db, setting, {
      last_run_at: startedAt,
      last_success_at: startedAt,
      last_imported_count: result.invoicesSaved,
      last_error:
        result.errors.length > 0
          ? result.errors.join("\n").slice(0, 1000)
          : null,
    });
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(
      "[gmail-invoice-import] mailbox failed:",
      setting.user_id,
      message,
    );
    await recordRun(db, setting, {
      last_run_at: startedAt,
      last_error: message.slice(0, 1000),
    });
    return { error: message };
  }
}

/** Reads the setting's label with the user's own Gmail token, in the tenant the token belongs to. */
async function importSettingMailbox(
  db: DbClient,
  setting: ImportSetting,
): Promise<MailboxResult> {
  const { data: token, error } = await db
    .from("gmail_tokens")
    .select("user_id, tenant_id, access_token, refresh_token, expires_at")
    .eq("user_id", setting.user_id)
    .eq("tenant_id", setting.tenant_id)
    .maybeSingle();
  if (error) {
    throw new Error(`gmail_tokens read failed: ${error.message}`);
  }
  if (!token) {
    throw new Error("Gmail is not connected for this user in this tenant");
  }

  const accessToken = await gmailAccessToken(token, gmailTokenSaver(db));
  const labelId = await findLabelId(accessToken, setting.label_name);
  if (!labelId) {
    throw new Error(`Gmail label "${setting.label_name}" not found`);
  }

  return importMailbox({
    tenantId: setting.tenant_id,
    listMessageIds: () =>
      listLabelMessageIds(accessToken, labelId, LOOKBACK_DAYS, LIST_LIMIT),
    getMessage: (messageId) => getMessage(accessToken, messageId),
    downloadAttachment: (messageId, attachmentId) =>
      downloadAttachment(accessToken, messageId, attachmentId),
    extract: extractInvoice,
    store: tenantInvoiceStore(db, setting.tenant_id),
  });
}

/** Writes the run's outcome on the setting row. */
async function recordRun(
  db: DbClient,
  setting: ImportSetting,
  values: {
    last_run_at: string;
    last_success_at?: string;
    last_imported_count?: number;
    last_error: string | null;
  },
) {
  const { error } = await db
    .from("gmail_invoice_imports")
    .update(values)
    .eq("user_id", setting.user_id)
    .eq("tenant_id", setting.tenant_id);
  if (error) {
    console.error(
      "[gmail-invoice-import] run status not recorded:",
      setting.user_id,
      error.message,
    );
  }
}
