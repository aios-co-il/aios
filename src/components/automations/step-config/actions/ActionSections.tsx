import { EmailActionConfig } from "../../EmailActionConfig";
import LeadActionConfig from "../../LeadActionConfig";
import { isLeadAction } from "../../leadActions";
import MailingActionConfig from "../../MailingActionConfig";
import { isMailingAction } from "../../mailingActions";
import SendSignatureActionConfig from "../../SendSignatureActionConfig";
import { AgentStepConfig } from "../agent-step/AgentStepConfig";
import { CreateTaskActionConfig } from "../create-task/CreateTaskActionConfig";
import { GreenAPIActionConfig } from "../green-api/GreenAPIActionConfig";
import { ManyChatWhatsAppActionConfig } from "../manychat/ManyChatWhatsAppActionConfig";
import { MetaWhatsAppActionConfig } from "../meta-whatsapp/MetaWhatsAppActionConfig";
import type { StepSectionProps } from "../panel/stepSectionProps";
import { ManusActionConfigs } from "./ManusActionConfigs";
import { TelegramSendConfig } from "./TelegramSendConfig";
import { UpdateStatusConfig } from "./UpdateStatusConfig";
import { WebhookUrlConfig } from "./WebhookUrlConfig";

/** The settings of the open agent or action step, whichever action it is. */
export function ActionSections(props: StepSectionProps) {
  const { node, tenantId, availableFields, handleConfigChange } = props;
  const actionType = node.action_type;
  const shared = {
    tenantId,
    configuration: node.configuration,
    onConfigChange: handleConfigChange,
  };

  return (
    <>
      {node.step_type === "agent" && (
        <AgentStepConfig {...shared} availableFields={availableFields} />
      )}
      {actionType === "email" && (
        <EmailActionConfig
          {...shared}
          availableFields={availableFields}
          triggerType={props.triggerType}
          automationId={props.automationId}
        />
      )}
      <WebhookUrlConfig {...props} />
      {actionType === "send_whatsapp" && (
        <ManyChatWhatsAppActionConfig
          {...shared}
          availableFields={availableFields}
        />
      )}
      {(actionType === "send_greenapi_message" ||
        actionType === "send_manus_message") && (
        <GreenAPIActionConfig
          {...shared}
          availableFields={availableFields}
          providerFilter={
            actionType === "send_manus_message" ? "manus_wa" : undefined
          }
        />
      )}
      {actionType === "send_meta_whatsapp_message" && (
        <MetaWhatsAppActionConfig
          {...shared}
          availableFields={availableFields}
        />
      )}
      <TelegramSendConfig {...props} />
      {actionType === "create_task" && (
        <CreateTaskActionConfig {...shared} availableFields={availableFields} />
      )}
      {actionType === "send_signature" && (
        <SendSignatureActionConfig {...shared} />
      )}
      {isLeadAction(actionType) && (
        <LeadActionConfig {...shared} actionType={actionType} />
      )}
      {isMailingAction(actionType) && (
        <MailingActionConfig {...shared} actionType={actionType!} />
      )}
      <ManusActionConfigs {...props} />
      <UpdateStatusConfig {...props} />
    </>
  );
}
