import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLeadStatuses } from "@/hooks/useLeadStatuses";
import { DELAY_UNITS } from "./delayUnits";

/** The settings of a delay step, as stored in the step's configuration. */
type DelayConfiguration = {
  delay_value?: number;
  delay_unit?: string;
  delay_require_same_status?: boolean;
  delay_stop_response_statuses?: Array<string>;
  delay_stop_if_lead_replied?: boolean;
};

type DelayStepConfigProps = {
  configuration: DelayConfiguration | undefined;
  onChange: (
    key: keyof DelayConfiguration,
    value: number | string | boolean | Array<string>,
  ) => void;
};

/**
 * Delay step settings: how long to wait, whether the lead must keep its status,
 * and which response statuses end the wait.
 */
export function DelayStepConfig({
  configuration,
  onChange,
}: DelayStepConfigProps) {
  const { activeStatuses: responseStatuses } = useLeadStatuses();
  const stops = configuration?.delay_stop_response_statuses ?? [];

  function toggleStop(statusKey: string, checked: boolean) {
    const next = checked
      ? [...stops, statusKey]
      : stops.filter((key) => key !== statusKey);
    onChange("delay_stop_response_statuses", next);
  }

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="delay-value" className="text-right block">
          זמן המתנה
        </Label>
        <Input
          id="delay-value"
          type="number"
          min={1}
          value={configuration?.delay_value || ""}
          onChange={(e) =>
            onChange("delay_value", parseInt(e.target.value) || 0)
          }
          placeholder="כמות"
          className="text-right"
        />
      </div>
      <div className="space-y-2">
        <Label className="text-right block">יחידה</Label>
        <Select
          value={configuration?.delay_unit || "minutes"}
          onValueChange={(unit) => onChange("delay_unit", unit)}
        >
          <SelectTrigger className="text-right" aria-label="יחידה">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DELAY_UNITS.map((unit) => (
              <SelectItem key={unit.value} value={unit.value}>
                {unit.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-start gap-2">
        <Checkbox
          id="delay-require-same-status"
          checked={configuration?.delay_require_same_status === true}
          onCheckedChange={(checked) =>
            onChange("delay_require_same_status", checked === true)
          }
        />
        <div className="space-y-1">
          <Label
            htmlFor="delay-require-same-status"
            className="text-right block"
          >
            להמשיך רק אם הליד עדיין באותו סטטוס
          </Label>
          <p className="text-xs text-muted-foreground">
            אם הסטטוס של הליד השתנה בזמן ההמתנה, השלבים הבאים לא ירוצו. מתאים
            לאוטומציה שמתחילה בהחלפת סטטוס של ליד.
          </p>
        </div>
      </div>
      <div className="flex items-start gap-2">
        <Checkbox
          id="delay-stop-if-lead-replied"
          checked={configuration?.delay_stop_if_lead_replied === true}
          onCheckedChange={(checked) =>
            onChange("delay_stop_if_lead_replied", checked === true)
          }
        />
        <div className="space-y-1">
          <Label
            htmlFor="delay-stop-if-lead-replied"
            className="text-right block"
          >
            לעצור אם הליד ענה
          </Label>
          <p className="text-xs text-muted-foreground">
            אם הליד שלח הודעה בזמן ההמתנה, השלבים הבאים לא ירוצו. מתאים לפולואפ
            אחרי הודעה ראשונה לליד חדש. עובד על תשובות בוואטסאפ (Green API
            ו-Meta), עדיין לא על ManyChat.
          </p>
        </div>
      </div>
      {configuration?.delay_require_same_status === true &&
        responseStatuses.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="text-right block text-sm font-medium">
              לעצור גם אם הליד קיבל אחד מהסטטוסים
            </legend>
            {responseStatuses.map((status) => {
              const id = `delay-stop-${status.status_key}`;
              return (
                <div
                  key={status.status_key}
                  className="flex items-center gap-2"
                >
                  <Checkbox
                    id={id}
                    checked={stops.includes(status.status_key)}
                    onCheckedChange={(checked) =>
                      toggleStop(status.status_key, checked === true)
                    }
                  />
                  <Label htmlFor={id}>{status.label}</Label>
                </div>
              );
            })}
          </fieldset>
        )}
    </>
  );
}
