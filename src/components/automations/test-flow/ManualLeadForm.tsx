import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ManualLeadInput } from "./types";

interface FieldSpec {
  key: Exclude<keyof ManualLeadInput, "notes">;
  label: string;
  placeholder: string;
  ltr?: boolean;
  type?: string;
}

const FIELDS: Array<FieldSpec> = [
  { key: "contact_name", label: "שם איש קשר", placeholder: "שם מלא" },
  { key: "company_name", label: "שם חברה", placeholder: "שם החברה" },
  { key: "phone", label: "טלפון", placeholder: "05X-XXXXXXX", ltr: true },
  {
    key: "email",
    label: "אימייל",
    placeholder: "email@example.com",
    ltr: true,
    type: "email",
  },
  { key: "source", label: "מקור", placeholder: "פייסבוק, גוגל..." },
];

interface ManualLeadFormProps {
  value: ManualLeadInput;
  onChange: (update: (prev: ManualLeadInput) => ManualLeadInput) => void;
  canRun: boolean;
}

/** A lead typed in by hand: contact, company, phone, email, source, notes. */
export function ManualLeadForm({
  value,
  onChange,
  canRun,
}: ManualLeadFormProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map((field) => (
          <div key={field.key} className="space-y-1.5">
            <Label className="text-xs">{field.label}</Label>
            <Input
              placeholder={field.placeholder}
              {...(field.ltr ? { dir: "ltr", className: "text-right" } : {})}
              type={field.type}
              value={value[field.key]}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, [field.key]: e.target.value }))
              }
            />
          </div>
        ))}
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">הערות</Label>
        <Textarea
          placeholder="הערות נוספות..."
          rows={2}
          value={value.notes}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, notes: e.target.value }))
          }
        />
      </div>
      {!canRun && (
        <p className="text-xs text-muted-foreground">
          יש למלא לפחות שם, טלפון או שם חברה
        </p>
      )}
    </>
  );
}
