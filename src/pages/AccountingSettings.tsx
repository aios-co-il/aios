import { Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { SumitAutoSync } from "@/components/AccountingSettings/SumitAutoSync";
import { SumitCardHeader } from "@/components/AccountingSettings/SumitCardHeader";
import { SumitCredentialsForm } from "@/components/AccountingSettings/SumitCredentialsForm";
import { SumitPageHeader } from "@/components/AccountingSettings/SumitPageHeader";
import { useSumitIntegration } from "@/components/AccountingSettings/useSumitIntegration";
import { useSumitSettingsForm } from "@/components/AccountingSettings/useSumitSettingsForm";

/** Settings page that connects the tenant to Sumit accounting. */
export default function AccountingSettings() {
  const { tenantId } = useCurrentTenant();
  const sumit = useSumitIntegration(tenantId);
  const form = useSumitSettingsForm(sumit);
  const { integration } = sumit;
  const saving = sumit.updateIntegration.isPending;

  if (sumit.isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <SumitPageHeader />
      <Card>
        <SumitCardHeader isActive={!!integration?.is_active} />
        <CardContent className="space-y-6">
          <SumitCredentialsForm
            integration={integration}
            form={form}
            saving={saving}
          />
          {integration?.is_active && (
            <SumitAutoSync
              integration={integration}
              saving={saving}
              onToggle={form.handleToggleAutoSync}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
