import { useState } from "react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { ManageIntegrationPermissionsDialog } from "@/components/forms/ManageIntegrationPermissionsDialog";
import { buildChatProviders } from "@/components/integration-settings/chat/chatProviders";
import { MoreIntegrationsCard } from "@/components/integration-settings/chat/MoreIntegrationsCard";
import { ProviderCard } from "@/components/integration-settings/chat/ProviderCard";
import { SharedIntegrations } from "@/components/integration-settings/chat/SharedIntegrations";
import { useChatProviderRows } from "@/components/integration-settings/chat/useChatProviderRows";
import { usePermittedGreenApi } from "@/components/integration-settings/chat/usePermittedGreenApi";
import { useToggleProvider } from "@/components/integration-settings/chat/useToggleProvider";
import { useWhatsAppGroups } from "@/components/integration-settings/chat/useWhatsAppGroups";
import { WhatsAppGroupsCard } from "@/components/integration-settings/chat/WhatsAppGroupsCard";

interface PermissionsTarget {
  open: boolean;
  integrationId: string;
  integrationName: string;
  integrationOwnerId?: string | null;
}

/** Chat providers, shared integrations, permissions and WhatsApp groups. */
export default function ChatIntegrations() {
  const { tenantId } = useCurrentTenant();
  const { userId } = useCurrentUser();
  const rows = useChatProviderRows(tenantId, userId);
  const permitted = usePermittedGreenApi(tenantId, userId);
  const groups = useWhatsAppGroups(tenantId);
  const toggleProvider = useToggleProvider(tenantId, userId, rows);
  const [permissions, setPermissions] = useState<PermissionsTarget>({
    open: false,
    integrationId: "",
    integrationName: "",
    integrationOwnerId: null,
  });

  return (
    <div className="container mx-auto p-6 max-w-6xl" dir="rtl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">אינטגרציות צ'אט</h1>
        <p className="text-muted-foreground">
          חברו ונהלו את ספקי הצ׳אט הזמינים לארגון.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {buildChatProviders(rows).map((provider) => (
          <ProviderCard
            key={provider.id}
            provider={provider}
            togglePending={toggleProvider.isPending}
            onToggle={(providerId, isActive) =>
              toggleProvider.mutate({ providerId, isActive })
            }
            onPermissions={({ integration, name }) =>
              integration &&
              setPermissions({
                open: true,
                integrationId: integration.id,
                integrationName: name,
                integrationOwnerId: integration.user_id,
              })
            }
          />
        ))}
      </div>
      <SharedIntegrations integrations={permitted} />
      <ManageIntegrationPermissionsDialog
        open={permissions.open}
        onOpenChange={(open) => setPermissions({ ...permissions, open })}
        integrationId={permissions.integrationId}
        integrationName={permissions.integrationName}
        integrationOwnerId={permissions.integrationOwnerId}
      />
      <WhatsAppGroupsCard state={groups} />
      <MoreIntegrationsCard />
    </div>
  );
}
