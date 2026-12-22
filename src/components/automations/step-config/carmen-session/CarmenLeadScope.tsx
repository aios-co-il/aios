import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CarmenFieldProps, CarmenWaConnection } from "./types";

const MAX_FIRST_MESSAGE = 1000;

interface CarmenLeadScopeProps extends CarmenFieldProps {
  connections: Array<CarmenWaConnection> | undefined;
}

/** Scope "the org's leads only": what it means, what is missing for it to work, and the first message. */
export function CarmenLeadScope({
  configuration,
  onConfigChange,
  connections,
}: CarmenLeadScopeProps) {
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
        <Label
          htmlFor="carmen-lead-first-message"
          className="text-right block font-semibold"
        >
          הודעה ראשונה לליד חדש
        </Label>
        <Textarea
          id="carmen-lead-first-message"
          value={configuration?.carmen_lead_first_message || ""}
          maxLength={MAX_FIRST_MESSAGE}
          onChange={(e) =>
            onConfigChange("carmen_lead_first_message", e.target.value)
          }
          placeholder="היי {{name}}, תודה שפנית אלינו! במה אפשר לעזור?"
          className="text-right min-h-[90px]"
          dir="rtl"
        />
        <p className="text-xs text-muted-foreground text-right">
          נשלחת פעם אחת לכל ליד חדש, מהקו שנבחר כאן. {"{{name}}"} מוחלף בשם
          הפרטי. שדה ריק: הסוכן רק עונה ולא פונה ראשון.
        </p>
      </div>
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
