import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { IdCard } from "lucide-react";
import type { ProfileForm, ProfileUpdate } from "./profileForm";
import { Field, SectionHeader } from "./ProfileParts";

/** Name, talent and the active switch. */
export function IdentityCard({
  form,
  update,
}: {
  form: ProfileForm;
  update: ProfileUpdate;
}) {
  return (
    <Card className="p-5">
      <SectionHeader
        icon={IdCard}
        title="זהות"
        subtitle="מי הסוכן הזה ומה התפקיד שלו"
      />
      <div className="grid grid-cols-1 md:grid-cols-[2fr_3fr_auto] gap-4 items-end">
        <Field label="שם הסוכן">
          <Input
            value={form.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </Field>
        <Field label="תפקיד / מומחיות (talent)">
          <Input
            value={form.talent}
            onChange={(e) => update({ talent: e.target.value })}
            placeholder="לדוגמה: יועצת CRM בכירה לסוכנויות שיווק"
          />
        </Field>
        <div className="flex items-center gap-2 pb-2">
          <Switch
            checked={form.active}
            onCheckedChange={(v) => update({ active: v })}
          />
          <Label className="text-sm">פעיל</Label>
        </div>
      </div>
    </Card>
  );
}
