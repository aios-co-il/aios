import { useState } from "react";
import { ShareIntegrationTenantsDialog } from "@/components/forms/ShareIntegrationTenantsDialog";
import { Card, CardContent } from "@/components/ui/card";
import { ConnectedLineCard } from "./ConnectedLineCard";
import { useLineActions } from "./useLineActions";
import type { Integration } from "./types";

type Props = {
  integrations: Array<Integration>;
  isLoading: boolean;
  tenantId: string | null | undefined;
  userId: string | null | undefined;
};

/** The tenant's connected lines, and the dialog that shares one with another organization. */
export function ConnectedLines({
  integrations,
  isLoading,
  tenantId,
  userId,
}: Props) {
  const actions = useLineActions(tenantId);
  const [sharingIntegration, setSharingIntegration] =
    useState<Integration | null>(null);
  return (
    <>
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">מספרים מחוברים</h2>
        {isLoading ? (
          <div className="py-10 text-center text-muted-foreground">טוען...</div>
        ) : integrations.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              עדיין לא חובר מספר WhatsApp רשמי.
            </CardContent>
          </Card>
        ) : (
          integrations.map((integration) => (
            <ConnectedLineCard
              key={integration.id}
              integration={integration}
              tenantId={tenantId}
              userId={userId}
              actions={actions}
              onShare={setSharingIntegration}
            />
          ))
        )}
      </div>
      {sharingIntegration && (
        <ShareIntegrationTenantsDialog
          open={Boolean(sharingIntegration)}
          onOpenChange={(open) => {
            if (!open) {
              setSharingIntegration(null);
            }
          }}
          integrationId={sharingIntegration.id}
          integrationName={
            sharingIntegration.settings?.verified_name ||
            sharingIntegration.display_name ||
            "Meta WhatsApp"
          }
        />
      )}
    </>
  );
}
