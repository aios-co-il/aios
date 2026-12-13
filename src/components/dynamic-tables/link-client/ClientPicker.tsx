/* eslint-disable @typescript-eslint/no-explicit-any -- client rows with joined agency */
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

/** The client search box and the client select. */
export function ClientPicker({
  search,
  onSearch,
  clients,
  isLoading,
  value,
  onChange,
}: {
  search: string;
  onSearch: (v: string) => void;
  clients: Array<any>;
  isLoading: boolean;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>חיפוש לקוח</Label>
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="הקלד שם לקוח..."
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            className="pr-9"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>בחר לקוח</Label>
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger>
            <SelectValue placeholder={isLoading ? "טוען..." : "בחר לקוח"} />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {clients.length === 0 && (
              <div className="py-4 text-center text-sm text-muted-foreground">
                לא נמצאו לקוחות
              </div>
            )}
            {clients.map((client: any) => (
              <SelectItem key={client.id} value={client.id}>
                {client.name}
                {client.agencies?.name && (
                  <span className="text-muted-foreground text-xs mr-2">
                    ({client.agencies.name})
                  </span>
                )}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
