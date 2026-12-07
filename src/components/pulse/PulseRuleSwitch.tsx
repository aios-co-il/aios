import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { PulseAlertRules } from "@/lib/pulseAlertRules";

/** The pulse rules that are only an on/off switch in the rules dialog. */
type PulseRuleSwitchKey =
  | "instant_wa_critical_only"
  | "disconnected_enabled"
  | "report_off_spending_enabled";

/** Each switch's label and the line under it. */
const RULE_SWITCH_TEXT: Record<
  PulseRuleSwitchKey,
  { label: string; description: string }
> = {
  instant_wa_critical_only: {
    label: "רק התראות קריטיות",
    description:
      "WhatsApp מיידי רק על חסימת תשלום, חשבון מושעה או מושבת, מודעה שנדחתה, קמפיין שהפלטפורמה עצרה וחיבור שנותק. כל השאר (חריגות קמפיין, סנכרון ישן, טבלה חסרה או כבויה, CPL, אין קשר) נשאר בדשבורד ובדופק היומי, גם אם המתג שלו פועל.",
  },
  disconnected_enabled: {
    label: "ניתוק / חשבון לא פעיל",
    description:
      "חיבור שנותק (Google וכו׳), קמפיין שהפלטפורמה עצרה, מודעה שנדחתה, חסימת תשלום או חשבון מושבת. בלי רק-קריטי: גם דוח מנותק וסנכרון ישן",
  },
  report_off_spending_enabled: {
    label: "דוח כבוי שעדיין מוציא",
    description:
      "דוח שסומן כבוי אבל הקמפיינים שלו הוציאו כסף ב-3 הימים האחרונים",
  },
};

type RuleSwitchesProps = {
  keys: Array<PulseRuleSwitchKey>;
  rules: PulseAlertRules;
  onChange: (update: (prev: PulseAlertRules) => PulseAlertRules) => void;
};

/** These pulse rules' on/off switches; a rule is on unless saved as false. */
export function PulseRuleSwitches({
  keys,
  rules,
  onChange,
}: RuleSwitchesProps) {
  return keys.map((rule) => (
    <div
      key={rule}
      className="flex items-center justify-between gap-3 rounded-lg border p-3"
    >
      <div>
        <Label className="text-sm" htmlFor={`pulse-rule-${rule}`}>
          {RULE_SWITCH_TEXT[rule].label}
        </Label>
        <p className="text-xs text-muted-foreground">
          {RULE_SWITCH_TEXT[rule].description}
        </p>
      </div>
      <Switch
        id={`pulse-rule-${rule}`}
        checked={rules[rule] !== false}
        onCheckedChange={(checked) =>
          onChange((prev) => ({ ...prev, [rule]: checked }))
        }
      />
    </div>
  ));
}
