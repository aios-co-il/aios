import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Status picker for the invoice list, with the number of invoices it shows. */
export function InvoiceStatusFilter({
  value,
  onChange,
  count,
}: {
  value: string;
  onChange: (value: string) => void;
  count: number;
}) {
  return (
    <div className="flex items-center gap-3 mt-4">
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-[180px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">כל הסטטוסים</SelectItem>
          <SelectItem value="pending">בעיבוד</SelectItem>
          <SelectItem value="processed">זוהה - ממתין לשיוך</SelectItem>
          <SelectItem value="linked">נשמר כהוצאה</SelectItem>
          <SelectItem value="failed">נכשל</SelectItem>
        </SelectContent>
      </Select>
      <Badge variant="secondary">{count} חשבוניות</Badge>
    </div>
  );
}
