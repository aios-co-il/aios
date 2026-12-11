import { CallerPoliciesTab } from "@/components/agents/tabs/caller-policies/CallerPoliciesTab";
import { ApprovalsTab } from "@/components/agents/tabs/ApprovalsTab";
import { CarmenConversationAccessTab } from "@/components/agents/tabs/CarmenConversationAccessTab";
import { CarmenPermissionsTab } from "@/components/agents/tabs/CarmenPermissionsTab";
import { ProfileTab } from "@/components/agents/tabs/ProfileTab";
import GreenAPISettings from "@/pages/GreenAPISettings";
import ManusWhatsAppSettings from "@/pages/ManusWhatsAppSettings";
import MetaWhatsAppSettings from "@/pages/MetaWhatsAppSettings";
import SkinsManager from "@/pages/SkinsManager";
import { CarmenAutomationsList } from "../CarmenAutomationsList";
import { CarmenSubAgents } from "../CarmenSubAgents";
import { BrainSection } from "./BrainSection";
import {
  AgentsSection,
  CostsSection,
  KnowledgeSection,
  ToolsSection,
} from "./SettingsSections";
import type { SettingsSection } from "./settingsSectionList";
import type { CarmenAgent } from "./useCarmenAgent";
import { WhatsAppConnections } from "./WhatsAppConnections";

/** The page of one settings section (`settings/<section>[/<id>]`). */
export function SettingsBody({
  agent,
  settingsSection,
  parts,
  tenantId,
  onNavigate,
}: {
  agent: CarmenAgent;
  settingsSection: SettingsSection | null;
  parts: Array<string>;
  tenantId: string | null;
  onNavigate: (path: string) => void;
}) {
  function manageKeys() {
    onNavigate("settings/brain");
  }

  switch (settingsSection) {
    case "identity":
      return <ProfileTab agent={agent} onManageKeys={manageKeys} />;
    case "brain":
      return (
        <BrainSection
          agent={agent}
          tenantId={tenantId}
          manageKeys={manageKeys}
        />
      );
    case "skins":
      return <SkinsManager embedded />;
    case "knowledge":
      return <KnowledgeSection agent={agent} />;
    case "tools":
      return <ToolsSection agent={agent} />;
    case "whatsapp": {
      const type = parts[2];
      if (type === "manus_wa") {
        return <ManusWhatsAppSettings embedded />;
      }
      if (type === "green_api") {
        return <GreenAPISettings embedded />;
      }
      if (type === "meta_whatsapp") {
        return <MetaWhatsAppSettings embedded />;
      }
      return (
        <WhatsAppConnections tenantId={tenantId} onNavigate={onNavigate} />
      );
    }
    case "automations":
      return <CarmenAutomationsList tenantId={tenantId} />;
    case "phones":
      return <CarmenConversationAccessTab agent={agent} />;
    case "callers":
      return <CallerPoliciesTab tenantId={tenantId} />;
    case "permissions":
      return <CarmenPermissionsTab />;
    case "agents":
      if (parts[2]) {
        return (
          <CarmenSubAgents
            tenantId={tenantId}
            agentId={parts[2]}
            onNavigate={onNavigate}
            onManageKeys={manageKeys}
          />
        );
      }
      return (
        <AgentsSection
          agent={agent}
          tenantId={tenantId}
          onNavigate={onNavigate}
          manageKeys={manageKeys}
        />
      );
    case "approvals":
      return <ApprovalsTab agent={agent} />;
    case "costs":
      return <CostsSection agent={agent} />;
    default:
      return null;
  }
}
