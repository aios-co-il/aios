import type { DbClient } from "../_shared/supabase-clients.ts";
import type { ImportedInvoiceRow, InvoiceStore } from "./mailbox-types.ts";

const BUCKET = "supplier-invoices";

/**
 * The store of one tenant, written with the service role. Every query names
 * the tenant, which the caller read from the user's gmail_invoice_imports row.
 */
export function tenantInvoiceStore(
  db: DbClient,
  tenantId: string,
): InvoiceStore {
  return {
    async importedMessageIds(messageIds) {
      if (messageIds.length === 0) {
        return new Set();
      }
      const { data, error } = await db
        .from("supplier_invoices")
        .select("gmail_message_id")
        .eq("tenant_id", tenantId)
        .in("gmail_message_id", messageIds);
      if (error) {
        throw new Error(`supplier_invoices read failed: ${error.message}`);
      }

      return new Set(data.flatMap((row) => row.gmail_message_id ?? []));
    },

    async suppliers() {
      const { data, error } = await db
        .from("suppliers")
        .select("id, name, email")
        .eq("tenant_id", tenantId);
      if (error) {
        throw new Error(`suppliers read failed: ${error.message}`);
      }

      return data;
    },

    async createSupplier(supplier) {
      const { data, error } = await db
        .from("suppliers")
        .insert({
          tenant_id: tenantId,
          name: supplier.name,
          type: supplier.type,
          email: supplier.email,
          notes: "נוצר אוטומטית מקליטת חשבוניות מ-Gmail",
        })
        .select("id, name, email")
        .single();
      if (error) {
        throw new Error(`supplier insert failed: ${error.message}`);
      }

      return data;
    },

    async uploadFile(bytes, contentType, extension) {
      const path = `${tenantId}/gmail-invoices/${crypto.randomUUID()}.${extension}`;
      const { error } = await db.storage
        .from(BUCKET)
        .upload(path, bytes, { contentType });
      if (error) {
        throw new Error(`invoice file upload failed: ${error.message}`);
      }

      return path;
    },

    async removeFile(path) {
      const { error } = await db.storage.from(BUCKET).remove([path]);
      if (error) {
        console.error(
          "[gmail-invoice-import] orphan file not removed:",
          path,
          error.message,
        );
      }
    },

    async insertInvoice(row: ImportedInvoiceRow) {
      // A part another run already wrote is left as it is and returns no row.
      const { data, error } = await db
        .from("supplier_invoices")
        .upsert(
          { ...row, tenant_id: tenantId },
          {
            onConflict: "tenant_id,gmail_message_id,gmail_part_id",
            ignoreDuplicates: true,
          },
        )
        .select("id");
      if (error) {
        throw new Error(`supplier_invoices insert failed: ${error.message}`);
      }

      return data.length > 0;
    },
  };
}
