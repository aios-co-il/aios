import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { InvoiceCard } from "./InvoiceCard";
import type { InvoiceIntakeData } from "./useInvoiceIntakeData";

/** Loading placeholders, the empty state, or one card per invoice. */
export function InvoiceList({
  data,
  tenantId,
}: {
  data: InvoiceIntakeData;
  tenantId: string | null | undefined;
}) {
  if (data.isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-32 w-full" />
        ))}
      </div>
    );
  }

  // Invoices only load once a tenant is chosen, so a non-empty list implies one.
  if (!tenantId || !data.invoices || data.invoices.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6 text-center text-muted-foreground">
          עדיין לא נקלטו חשבוניות
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {data.invoices.map((inv) => (
        <InvoiceCard
          key={inv.id}
          invoice={inv}
          suppliers={data.suppliers}
          clients={data.clients}
          agencies={data.agencies}
          tenantId={tenantId}
          onChanged={data.refreshInvoices}
        />
      ))}
    </div>
  );
}
