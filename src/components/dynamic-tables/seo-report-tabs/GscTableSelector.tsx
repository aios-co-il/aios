import { Settings2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { LinkedTable } from "./seoTableLinks";

/** Props for {@link GscTableSelector}. */
interface GscTableSelectorProps {
  tables: Array<LinkedTable>;
  selectedId: string;
  onSelect: (id: string) => void;
}

/** Picks which Search Console table the report shows. */
export function GscTableSelector({
  tables,
  selectedId,
  onSelect,
}: GscTableSelectorProps) {
  return (
    <Card className="border-primary/20">
      <CardContent className="p-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Settings2 className="h-4 w-4" />
            <span>חיבור Search Console:</span>
          </div>
          <Select value={selectedId} onValueChange={onSelect}>
            <SelectTrigger className="h-8 w-full max-w-full sm:w-[280px] text-sm">
              <SelectValue placeholder="בחר אתר Search Console" />
            </SelectTrigger>
            <SelectContent>
              {tables.map((table) => (
                <SelectItem key={table.id} value={table.id}>
                  {table.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}
