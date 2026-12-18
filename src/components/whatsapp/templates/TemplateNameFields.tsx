import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TemplateFormState } from "./useTemplateForm";

/** The template's name, category and language. */
export function TemplateNameFields({ state }: { state: TemplateFormState }) {
  const { form, setForm } = state;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label>שם התבנית</Label>
        <Input
          dir="ltr"
          placeholder="appointment_reminder"
          value={form.name}
          onChange={(event) =>
            setForm({
              ...form,
              name: event.target.value
                .toLowerCase()
                .replace(/[^a-z0-9_]/g, "_"),
            })
          }
        />
        <p className="text-xs text-muted-foreground">
          אותיות אנגליות קטנות, מספרים וקו תחתון בלבד.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label>קטגוריה</Label>
          <Select
            value={form.category}
            onValueChange={(category) => setForm({ ...form, category })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="UTILITY">שירות</SelectItem>
              <SelectItem value="MARKETING">שיווק</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>שפה</Label>
          <Select
            value={form.language}
            onValueChange={(language) => setForm({ ...form, language })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="he">עברית</SelectItem>
              <SelectItem value="en_US">English</SelectItem>
              <SelectItem value="ar">العربية</SelectItem>
              <SelectItem value="ru">Русский</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
