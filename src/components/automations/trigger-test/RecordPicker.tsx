import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { TriggerKind } from "./triggerDefaults";
import type { TestRecord } from "./types";

/** "Pick from the system" / "type in" switch for lead, client and task triggers. */
export function RecordSourceToggle({
  useExisting,
  onChange,
}: {
  useExisting: boolean;
  onChange: (useExisting: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button
        variant={useExisting ? "default" : "outline"}
        size="sm"
        onClick={() => onChange(true)}
        className="flex-1"
      >
        בחר מהמערכת
      </Button>
      <Button
        variant={!useExisting ? "default" : "outline"}
        size="sm"
        onClick={() => onChange(false)}
        className="flex-1"
      >
        הזן ידנית
      </Button>
    </div>
  );
}

interface RecordPickerProps {
  kind: TriggerKind;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  records: Array<TestRecord> | undefined;
  selectedId: string | null;
  onSelect: (record: TestRecord) => void;
}

/** Search box and list of the tenant's leads, clients or tasks. */
export function RecordPicker(props: RecordPickerProps) {
  const { kind } = props;
  const records = props.records || [];
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          value={props.searchQuery}
          onChange={(e) => props.onSearchChange(e.target.value)}
          placeholder={
            kind.isLeadTrigger
              ? "חפש ליד..."
              : kind.isClientTrigger
                ? "חפש לקוח..."
                : "חפש משימה..."
          }
          className="pr-9 text-right"
        />
      </div>
      <ScrollArea className="h-[160px] rounded-lg border">
        <div className="p-1 space-y-0.5">
          {records.map((record) => (
            <button
              key={record.id}
              className={cn(
                "w-full text-right px-3 py-2 rounded-md text-sm hover:bg-muted transition-colors",
                props.selectedId === record.id &&
                  "bg-primary/10 border border-primary/30",
              )}
              onClick={() => props.onSelect(record)}
            >
              <p className="font-medium truncate">
                {record.contact_name || record.title || record.id}
              </p>
              {record.phone && (
                <p className="text-xs text-muted-foreground">{record.phone}</p>
              )}
            </button>
          ))}
          {records.length === 0 && (
            <p className="text-center text-xs text-muted-foreground py-4">
              לא נמצאו תוצאות
            </p>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
