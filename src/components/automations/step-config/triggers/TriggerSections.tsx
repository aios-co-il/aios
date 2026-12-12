import StatusFilterTriggerConfig from "../../StatusFilterTriggerConfig";
import { triggerScope } from "../../../../../supabase/functions/_shared/automation-status/triggers.ts";
import { CarmenSessionConfig } from "../carmen-session/CarmenSessionConfig";
import { LeadSourceConfig } from "../lead-source/LeadSourceConfig";
import type { StepSectionProps } from "../panel/stepSectionProps";
import { LeadWebhookTrigger } from "../webhook-trigger/LeadWebhookTrigger";
import { TaskWebhookTrigger } from "../webhook-trigger/TaskWebhookTrigger";
import { useWebhookClients } from "../webhook-trigger/useWebhookClients";
import { WhatsAppTriggerConfig } from "../whatsapp-trigger/WhatsAppTriggerConfig";
import { GoogleTriggerFields } from "./GoogleTriggerFields";
import { InactiveLeadTriggerFields } from "./InactiveLeadTriggerFields";
import { MessageTriggerFields } from "./MessageTriggerFields";
import { ScheduleTriggerFields } from "./ScheduleTriggerFields";
import { StripeTriggerFields } from "./StripeTriggerFields";

/** The settings of the open trigger step, whichever trigger it is. */
export function TriggerSections(props: StepSectionProps) {
  const { node, tenantId, handleConfigChange, handleBulkConfigChange } = props;
  const webhookClients = useWebhookClients(tenantId, node.action_type);
  const isTrigger = node.step_type === "trigger";
  const leadSource = node.configuration?.lead_source || "any";

  return (
    <>
      {isTrigger && node.action_type === "lead_created" && (
        <LeadSourceConfig
          tenantId={tenantId}
          leadSource={leadSource}
          configuration={node.configuration}
          onConfigChange={handleConfigChange}
          onBulkConfigChange={handleBulkConfigChange}
        />
      )}
      {isTrigger && node.action_type === "whatsapp_message_received" && (
        <WhatsAppTriggerConfig
          tenantId={tenantId}
          configuration={node.configuration}
          onConfigChange={handleConfigChange}
        />
      )}
      {isTrigger && node.action_type === "carmen_whatsapp_session" && (
        <CarmenSessionConfig
          tenantId={tenantId}
          configuration={node.configuration}
          onConfigChange={handleConfigChange}
        />
      )}
      {isTrigger && triggerScope(node.action_type) && (
        <StatusFilterTriggerConfig
          triggerType={node.action_type || ""}
          tenantId={tenantId}
          configuration={node.configuration}
          onConfigChange={handleConfigChange}
          onBulkConfigChange={handleBulkConfigChange}
        />
      )}
      <MessageTriggerFields {...props} />
      <GoogleTriggerFields {...props} />
      <ScheduleTriggerFields {...props} />
      <InactiveLeadTriggerFields {...props} />
      <TaskWebhookTrigger {...props} />
      <LeadWebhookTrigger {...props} webhookClients={webhookClients} />
      <StripeTriggerFields {...props} />
    </>
  );
}
