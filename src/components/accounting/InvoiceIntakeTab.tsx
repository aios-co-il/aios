import { useState } from "react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { Card, CardContent } from "@/components/ui/card";
import { InvoiceDropzone } from "./invoice-intake/InvoiceDropzone";
import { InvoiceList } from "./invoice-intake/InvoiceList";
import { InvoiceStatusFilter } from "./invoice-intake/InvoiceStatusFilter";
import { useInvoiceIntakeData } from "./invoice-intake/useInvoiceIntakeData";
import { useInvoiceUpload } from "./invoice-intake/useInvoiceUpload";

/** Accounting tab where invoices are uploaded, read by AI and saved as expenses. */
export function InvoiceIntakeTab() {
  const { tenantId } = useCurrentTenant();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const data = useInvoiceIntakeData(tenantId, statusFilter);
  const { uploading, handleFiles } = useInvoiceUpload(
    tenantId,
    data.refreshInvoices,
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-6">
          <InvoiceDropzone uploading={uploading} onFiles={handleFiles} />
          <InvoiceStatusFilter
            value={statusFilter}
            onChange={setStatusFilter}
            count={data.invoices?.length || 0}
          />
        </CardContent>
      </Card>
      <InvoiceList data={data} tenantId={tenantId} />
    </div>
  );
}
