import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { EventForm } from "./useEventForm";

function Field({
  id,
  label,
  type,
  value,
  onChange,
}: {
  id: string;
  label: string;
  type: "date" | "time";
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** Title, description and start/end date and time of the event. */
export function EventFields({ form }: { form: EventForm }) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="title">כותרת</Label>
        <Input
          id="title"
          value={form.title}
          onChange={(e) => form.setTitle(e.target.value)}
          placeholder="כותרת האירוע"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">תיאור</Label>
        <Textarea
          id="description"
          value={form.description}
          onChange={(e) => form.setDescription(e.target.value)}
          placeholder="תיאור האירוע (אופציונלי)"
          rows={3}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field
          id="startDate"
          label="תאריך התחלה"
          type="date"
          value={form.startDate}
          onChange={form.setStartDate}
        />
        <Field
          id="startTime"
          label="שעת התחלה"
          type="time"
          value={form.startTime}
          onChange={form.setStartTime}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field
          id="endDate"
          label="תאריך סיום"
          type="date"
          value={form.endDate}
          onChange={form.setEndDate}
        />
        <Field
          id="endTime"
          label="שעת סיום"
          type="time"
          value={form.endTime}
          onChange={form.setEndTime}
        />
      </div>
    </div>
  );
}
