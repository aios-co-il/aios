import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { hasInvalidVariableSyntax } from "./templateRules";
import type { TemplateFormState } from "./useTemplateForm";

/** The body with an example per variable, the footer and the opt-in button. */
export function TemplateBodyFields({ state }: { state: TemplateFormState }) {
  const { form, setForm, examples, setExamples, formVariables } = state;

  return (
    <>
      <div className="space-y-2">
        <Label>תוכן ההודעה</Label>
        <Textarea
          value={form.body}
          onChange={(event) => setForm({ ...form, body: event.target.value })}
          placeholder={"שלום {{1}}, הפגישה שלך נקבעה לתאריך {{2}}."}
          className="min-h-28"
        />
        <p className="text-xs text-muted-foreground">
          משתנים נכתבים ברצף: {"{{1}}"}, {"{{2}}"} וכן הלאה.
        </p>
        {hasInvalidVariableSyntax(form.body) && (
          <p className="text-xs text-destructive">
            משתנים חייבים להיות מספריים וברצף, למשל {"{{1}}"} ואז {"{{2}}"}.
          </p>
        )}
      </div>
      {formVariables.map((variable, index) => (
        <div className="space-y-2" key={variable}>
          <Label>דוגמה עבור {`{{${variable}}}`}</Label>
          <Input
            value={examples[index] ?? ""}
            onChange={(event) =>
              setExamples((current) =>
                current.map((value, itemIndex) =>
                  itemIndex === index ? event.target.value : value,
                ),
              )
            }
            placeholder={index === 0 ? "דוד" : "01/08/2026 בשעה 15:00"}
          />
        </div>
      ))}
      <div className="space-y-2">
        <Label>שורת סיום (אופציונלי)</Label>
        <Input
          value={form.footer}
          onChange={(event) =>
            setForm({ ...form, footer: event.target.value.slice(0, 60) })
          }
          placeholder="AIOS — כאן בשבילך"
        />
        <p className="text-xs text-muted-foreground">{form.footer.length}/60</p>
        {(form.footer.includes("{{") || form.footer.includes("}}")) && (
          <p className="text-xs text-destructive">
            שורת סיום אינה תומכת במשתנים.
          </p>
        )}
      </div>
      <div className="flex items-start gap-2 rounded-md border p-3">
        <Checkbox
          id="optin-quick-reply"
          checked={form.withOptInButton}
          onCheckedChange={(value) =>
            setForm({ ...form, withOptInButton: value === true })
          }
        />
        <div className="space-y-1">
          <Label htmlFor="optin-quick-reply" className="font-normal">
            הוסף כפתור אישור קבלת לידים (Quick Reply)
          </Label>
          <p className="text-xs text-muted-foreground">
            טקסט הכפתור: «אני מאשר/ת קבלת לידים» · payload: LEAD_OPTIN_YES.
            מומלץ לתבנית <code dir="ltr">lead_optin_confirm_he</code>.
          </p>
        </div>
      </div>
    </>
  );
}
