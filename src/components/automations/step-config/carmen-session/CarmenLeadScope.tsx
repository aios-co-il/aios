import { useLeadStatuses } from "@/hooks/useLeadStatuses";
import { ResponseStatusesFieldset } from "../../ResponseStatusesFieldset";
import { CarmenLeadMessage } from "./CarmenLeadMessage";
import { LEAD_MESSAGES } from "./leadMessages";
import type { CarmenFieldProps, CarmenWaConnection } from "./types";

interface CarmenLeadScopeProps extends CarmenFieldProps {
  connections: Array<CarmenWaConnection> | undefined;
}

/** Scope "the org's leads only": what it means, what is missing for it to work, and the messages it starts itself. */
export function CarmenLeadScope({
  configuration,
  onConfigChange,
  connections,
}: CarmenLeadScopeProps) {
  const { activeStatuses } = useLeadStatuses();
  const missing = missingForLeads(configuration, connections);
  return (
    <div className="space-y-3">
      <div className="bg-blue-500/10 border border-blue-500/30 rounded p-2">
        <p className="text-xs text-blue-600 text-right">
          הסוכן עונה רק למספרים ששייכים ללידים של הארגון הזה, בלי מילת הפעלה.
          מול ליד הוא רואה רק את הכרטיס שלו, ויכול רק לרשום עדכון ולשנות סטטוס.
        </p>
      </div>
      {missing.map((text) => (
        <div
          key={text}
          role="alert"
          className="bg-yellow-500/10 border border-yellow-500/30 rounded p-2"
        >
          <p className="text-xs text-yellow-600 text-right">{text}</p>
        </div>
      ))}
      <div className="space-y-2">
        <ResponseStatusesFieldset
          legend="לענות רק ללידים בסטטוסים האלה"
          idPrefix="lead-answer"
          statuses={activeStatuses}
          selected={configuration?.carmen_lead_response_statuses ?? []}
          onChange={(next) =>
            onConfigChange("carmen_lead_response_statuses", next)
          }
        />
        <p className="text-xs text-muted-foreground text-right">
          בלי סימון, הסוכן עונה לכל ליד שכותב. ההודעות למטה לא תלויות בזה. בכל
          מקרה, אחרי שאדם כתב לליד מהמערכת או מהטלפון של הקו, הסוכן שותק 12
          שעות.
        </p>
      </div>
      {LEAD_MESSAGES.map((message) => (
        <CarmenLeadMessage
          key={message.setting}
          {...message}
          value={configuration?.[message.setting] || ""}
          onChange={(text) => onConfigChange(message.setting, text)}
        />
      ))}
    </div>
  );
}

/** What stops the agent from talking to leads: no agent, or a line that is not the org's own gateway. */
function missingForLeads(
  configuration: CarmenFieldProps["configuration"],
  connections: Array<CarmenWaConnection> | undefined,
): Array<string> {
  const line = connections?.find(
    (c) => c.id === configuration?.carmen_integration_id,
  );
  const isOwnGateway =
    line?.integration_type === "manus_wa" && !line.shared_from_tenant_name;
  return [
    configuration?.agent_id ? "" : "יש לבחור סוכן למעלה, אחרת לידים לא ייענו.",
    !connections || isOwnGateway
      ? ""
      : 'יש לבחור למטה קו גייטווי של הארגון עצמו. קו משותף, Green API או "כל החיבורים" לא עונים ללידים.',
  ].filter(Boolean);
}
