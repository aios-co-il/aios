import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAgencies } from "@/hooks/useEntityLists";

/** Select of the agencies the tenant owns or was given access to. */
export default function AgencyPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const { data: agencies = [], isLoading } = useAgencies();

  return (
    <div className="space-y-2">
      <Label className="text-right block">סוכנות</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="text-right">
          <SelectValue placeholder={isLoading ? "טוען..." : "בחר סוכנות"} />
        </SelectTrigger>
        <SelectContent className="bg-background z-[100]">
          {agencies.map((agency) => (
            <SelectItem key={agency.id} value={agency.id}>
              {agency.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
