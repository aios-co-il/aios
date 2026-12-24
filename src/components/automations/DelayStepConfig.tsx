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
import { ResponseStatusesFieldset } from "./ResponseStatusesFieldset";
import { DELAY_UNITS } from "./delayUnits";

/** The settings of a delay step, as stored in the step's configuration. */
export type DelayConfiguration = {
  delay_value?: number;
  delay_unit?: string;
  delay_require_same_status?: boolean;
  delay_stop_response_statuses?: Array<string>;
  delay_stop_if_lead_replied?: boolean;
  delay_skip_shabbat?: boolean;
};

/** Sets one key of the delay step's configuration. */
export type DelayChange = (
  key: keyof DelayConfiguration,
  value: number | string | boolean | Array<string>,
) => void;

type DelayStepConfigProps = {
  configuration: DelayConfiguration | undefined;
  onChange: DelayChange;
};

/**
 * Delay step settings: how long to wait, whether the lead must keep its status,
 * whether Shabbat is skipped, and which response statuses end the wait.
 */
export function DelayStepConfig({
  configuration,
  onChange,
}: DelayStepConfigProps) {
  const { activeStatuses: responseStatuses } = useLeadStatuses();
  const stops = configuration?.delay_stop_response_statuses ?? [];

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
      <div className="flex items-start gap-2">
        <Checkbox
          id="delay-skip-shabbat"
          checked={configuration?.delay_skip_shabbat === true}
          onCheckedChange={(checked) =>
            onChange("delay_skip_shabbat", checked === true)
          }
        />
        <div className="space-y-1">
          <Label htmlFor="delay-skip-shabbat" className="text-right block">
            לא להמשיך בשבת
          </Label>
          <p className="text-xs text-muted-foreground">
            אם ההמתנה מסתיימת בשבת או ביום ראשון לפני 8:30, השלבים הבאים ירוצו
            ביום ראשון ב-8:30.
          </p>
        </div>
      </div>
      {configuration?.delay_require_same_status === true && (
        <ResponseStatusesFieldset
          legend="לעצור גם אם הליד קיבל אחד מהסטטוסים"
          idPrefix="delay-stop"
          statuses={responseStatuses}
          selected={stops}
          onChange={(next) => onChange("delay_stop_response_statuses", next)}
        />
      )}
    </>
  );
}
