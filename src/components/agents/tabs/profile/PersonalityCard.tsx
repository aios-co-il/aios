import { WRITING_STYLE_OPTIONS } from "../../agentToneOptions";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Heart } from "lucide-react";
import type { ProfileForm, ProfileUpdate } from "./profileForm";
import { Field, SectionHeader } from "./ProfileParts";

/** Personality, soul, writing style, length and language. */
export function PersonalityCard({
  form,
  update,
}: {
  form: ProfileForm;
  update: ProfileUpdate;
}) {
  return (
    <Card className="p-5">
      <SectionHeader
        icon={Heart}
        title="אישיות ונשמה"
        subtitle="האופי, הטון, ומה מניע את הסוכן"
      />
      <div className="space-y-4">
        <Field
          label="אישיות"
          hint="איך הסוכן מתנהל בשיחה — מה הטון, ההומור, רמת הפורמליות, כיצד מגיב ללחץ"
        >
          <Textarea
            rows={6}
            value={form.personality}
            onChange={(e) => update({ personality: e.target.value })}
            placeholder="לדוגמה: רגועה, מקצועית, אסרטיבית כשצריך. שואלת שאלות חדות ולא נכנעת לחצי-תשובות..."
          />
        </Field>

        <Field
          label="נשמה / מטרת קיום"
          hint="למה הסוכן קיים — המטרה העל-זמנית שלו במערכת"
        >
          <Textarea
            rows={5}
            value={form.soul}
            onChange={(e) => update({ soul: e.target.value })}
            placeholder="לדוגמה: לוודא שאף לקוח לא נופל בין הכיסאות, ולתת לצוות ראייה בזמן אמת על בריאות תיק הלקוחות..."
          />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="סגנון כתיבה">
            <Select
              value={form.writing_style || "none"}
              onValueChange={(v) =>
                update({ writing_style: v === "none" ? "" : v })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WRITING_STYLE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="אורך תשובה">
            <Select
              value={form.response_length || "none"}
              onValueChange={(v) =>
                update({ response_length: v === "none" ? "" : v })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">ברירת מחדל</SelectItem>
                <SelectItem value="short">קצר (2-3 משפטים)</SelectItem>
                <SelectItem value="medium">בינוני</SelectItem>
                <SelectItem value="detailed">מפורט</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="שפה">
            <Select
              value={form.language}
              onValueChange={(v) => update({ language: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="he">עברית</SelectItem>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="ar">العربية</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      </div>
    </Card>
  );
}
