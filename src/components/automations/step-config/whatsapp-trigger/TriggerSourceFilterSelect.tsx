import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SOURCES = [
  { value: "all", label: "כל ההודעות" },
  { value: "all_groups", label: "כל הקבוצות" },
  { value: "all_groups_except", label: "כל הקבוצות חוץ מ..." },
  { value: "multiple_groups", label: "קבוצות מרובות" },
  { value: "group", label: "קבוצה ספציפית" },
  { value: "specific_phones", label: "מספרי טלפון ספציפיים" },
  { value: "private", label: "שיחות פרטיות בלבד" },
  { value: "tagged_contact", label: "איש קשר מתויג" },
];

/** Which messages start the flow: all, groups, phones, private chats or tagged contacts. */
export function TriggerSourceFilterSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-right block">מקור הודעות</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="text-right">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SOURCES.map((source) => (
            <SelectItem key={source.value} value={source.value}>
              {source.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
