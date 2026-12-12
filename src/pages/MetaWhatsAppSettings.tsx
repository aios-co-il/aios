import { useState } from "react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import {
  ConnectViaChoice,
  type ConnectVia,
} from "@/components/whatsapp/ConnectViaChoice";
import { KapsoConnectCard } from "@/components/whatsapp/KapsoConnectCard";
import { ConfigErrorAlert } from "./MetaWhatsAppSettings/ConfigErrorAlert";
import { ConnectedLines } from "./MetaWhatsAppSettings/ConnectedLines";
import { EmbeddedSignupCard } from "./MetaWhatsAppSettings/EmbeddedSignupCard";
import { ManualConnectCard } from "./MetaWhatsAppSettings/ManualConnectCard";
import { SettingsHeader } from "./MetaWhatsAppSettings/SettingsHeader";
import { WebhookCard } from "./MetaWhatsAppSettings/WebhookCard";
import { useDiagnose } from "./MetaWhatsAppSettings/useLineActions";
import { useEmbeddedSignup } from "./MetaWhatsAppSettings/useEmbeddedSignup";
import { useManualConnect } from "./MetaWhatsAppSettings/useManualConnect";
import {
  useMetaConfig,
  useMetaLines,
} from "./MetaWhatsAppSettings/useMetaQueries";

export type MetaWhatsAppSettingsProps = {
  /** Render inside a host screen (e.g. Carmen's side panel): no page chrome, no navigation. */
  embedded?: boolean;
};

/** The official WhatsApp (Meta Cloud API) settings: connect via Kapso or Meta, and manage lines. */
export default function MetaWhatsAppSettings({
  embedded = false,
}: MetaWhatsAppSettingsProps = {}) {
  const { tenantId } = useCurrentTenant();
  const { userId } = useCurrentUser();
  const [connectVia, setConnectVia] = useState<ConnectVia>("kapso");
  // Kapso is the default; the direct Meta cards stay mounted (their state is kept) but hidden.
  const metaHidden = Boolean(tenantId) && connectVia === "kapso";
  const { data: config, error: configError } = useMetaConfig(tenantId);
  const { data: integrations = [], isLoading } = useMetaLines(tenantId, userId);
  const manual = useManualConnect(tenantId);
  const signup = useEmbeddedSignup(tenantId, config, manual.setShowManual);
  const diagnoseMutation = useDiagnose(tenantId);

  return (
    <div
      className={embedded ? "w-full" : "container mx-auto max-w-5xl p-6"}
      dir="rtl"
    >
      {!embedded && <SettingsHeader />}

      {configError && <ConfigErrorAlert />}

      {tenantId && (
        <ConnectViaChoice value={connectVia} onChange={setConnectVia} />
      )}

      <EmbeddedSignupCard
        signup={signup}
        config={config}
        hidden={metaHidden}
        embedded={embedded}
        setShowManual={manual.setShowManual}
      />

      {tenantId && connectVia === "kapso" && (
        <KapsoConnectCard tenantId={tenantId} />
      )}

      <ManualConnectCard
        manual={manual}
        config={config}
        integrations={integrations}
        diagnoseMutation={diagnoseMutation}
        metaHidden={metaHidden}
      />

      <WebhookCard />

      <ConnectedLines
        integrations={integrations}
        isLoading={isLoading}
        tenantId={tenantId}
        userId={userId}
      />
    </div>
  );
}
