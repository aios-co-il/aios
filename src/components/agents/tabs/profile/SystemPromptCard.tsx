import type { Tables } from "@/integrations/supabase/types";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Sparkles, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import type { ProfileForm, ProfileUpdate } from "./profileForm";
import { Field, SectionHeader } from "./ProfileParts";
import { BuiltInInstructions } from "./BuiltInInstructions";

/** The system prompt override beside the built-in instructions. */
export function SystemPromptCard({
  agent,
  form,
  update,
  carmen,
}: {
  agent: Tables<"ai_agents">;
  form: ProfileForm;
  update: ProfileUpdate;
  carmen: boolean;
}) {
  return (
    <Card className="p-5">
      <SectionHeader
        icon={Sparkles}
        title="הנחיות מערכת (System Prompt)"
        subtitle="טקסט שדורס את הבנייה האוטומטית מהשדות לעיל"
      />

      {/* Built-in baseline instructions (read-only, expandable) */}
      <BuiltInInstructions
        carmen={carmen}
        agentName={agent.name}
        onAppend={(text) => {
          const current = form.system_prompt?.trim() || "";
          update({
            system_prompt: current ? `${current}\n\n${text}` : text,
          });
          toast.success("ההנחיות המובנות הועתקו לעריכה");
        }}
      />

      <Field
        label={
          <span className="flex items-center gap-2">
            System Prompt מותאם
            <span className="text-xs text-muted-foreground font-normal">
              ({form.system_prompt.length.toLocaleString()} תווים)
            </span>
          </span>
        }
        hint="השאר ריק כדי שהמערכת תבנה אוטומטית מהזהות, האישיות, הנשמה, המטרות והידע. הוסף כאן הנחיות נוספות מעבר למובנות."
      >
        <Textarea
          rows={12}
          value={form.system_prompt}
          onChange={(e) => update({ system_prompt: e.target.value })}
          placeholder="ריק = שימוש בהנחיות המובנות. מלא = החלפת ההנחיות המובנות בטקסט הזה (או הוספה אם תעתיק את המובנות לעיל ותוסיף בסוף)."
          className="font-mono text-xs"
        />
      </Field>
      {form.system_prompt && (
        <div className="mt-2 flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400">
          <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <span>
            שדה זה דורס את ההנחיות המובנות. אם רוצים להוסיף עליהן — לחצי "העתק
            לעריכה" למעלה.
          </span>
        </div>
      )}
    </Card>
  );
}
