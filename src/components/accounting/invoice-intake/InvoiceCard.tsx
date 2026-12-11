import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InvoiceCardHeader } from "./InvoiceCardHeader";
import { InvoiceFields } from "./InvoiceFields";
import { InvoiceLinkSelect } from "./InvoiceLinkSelect";
import {
  invoiceFormFrom,
  type ClientOption,
  type InvoiceUpload,
  type NamedOption,
} from "./types";
import { useInvoiceCardActions } from "./useInvoiceCardActions";

/** One uploaded invoice: its file, extracted fields, links and save-as-expense action. */
export function InvoiceCard({
  invoice,
  suppliers,
  clients,
  agencies,
  tenantId,
  onChanged,
}: {
  invoice: InvoiceUpload;
  suppliers: Array<NamedOption>;
  clients: Array<ClientOption>;
  agencies: Array<NamedOption>;
  tenantId: string;
  onChanged: () => void;
}) {
  const [form, setForm] = useState(() => invoiceFormFrom(invoice));
  const actions = useInvoiceCardActions({
    invoice,
    form,
    clients,
    tenantId,
    onChanged,
  });
  const linked = invoice.status === "linked";

  return (
    <Card>
      <CardContent className="pt-6">
        <InvoiceCardHeader
          invoice={invoice}
          onOpenFile={actions.openFile}
          onRemove={actions.remove}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <InvoiceFields form={form} setForm={setForm} disabled={linked} />
          <InvoiceLinkSelect
            label="שיוך לספק"
            value={form.supplier_id}
            options={suppliers}
            onChange={(v) => setForm({ ...form, supplier_id: v })}
            disabled={linked}
          />
          <InvoiceLinkSelect
            label="שיוך ללקוח"
            value={form.client_id}
            options={clients}
            onChange={(v) => setForm({ ...form, client_id: v })}
            disabled={linked}
          />
          <InvoiceLinkSelect
            label="שיוך לסוכנות"
            value={form.agency_id}
            options={agencies}
            onChange={(v) => setForm({ ...form, agency_id: v })}
            disabled={linked}
          />
          <div className="flex items-end">
            {!linked && (
              <Button
                onClick={actions.saveAsExpense}
                disabled={actions.saving}
                className="w-full"
              >
                {actions.saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "שמור כהוצאה"
                )}
              </Button>
            )}
          </div>
        </div>

        {invoice.error_message && (
          <p className="text-xs text-destructive mt-2">
            {invoice.error_message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
