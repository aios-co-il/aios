import { Plus, RefreshCw, Settings2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { LinkedTable } from "./seoTableLinks";

/** Props for {@link GaConnectionCard}. */
interface GaConnectionCardProps {
  gaTables: Array<LinkedTable>;
  selectedId: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  syncPending: boolean;
  onSync: () => void;
}

/** Picks the Analytics table, opens a new connection, and syncs it. */
export function GaConnectionCard({
  gaTables,
  selectedId,
  onSelect,
  onCreate,
  syncPending,
  onSync,
}: GaConnectionCardProps) {
  return (
    <Card className="border-primary/20">
      <CardContent className="p-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Settings2 className="h-4 w-4" />
            <span>חיבור Analytics:</span>
          </div>
          <Select value={selectedId} onValueChange={onSelect}>
            <SelectTrigger className="h-8 w-full max-w-full sm:w-[280px] text-sm">
              <SelectValue placeholder="בחר חשבון Analytics" />
            </SelectTrigger>
            <SelectContent>
              {gaTables.map((table) => (
                <SelectItem key={table.id} value={table.id}>
                  {gaTableLabel(table)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={onCreate}
            title="צור חיבור Analytics חדש"
          >
            <Plus className="h-4 w-4" />
          </Button>
          {selectedId && (
            <>
              <Badge variant="secondary" className="text-xs">
                {gaTables.find((t) => t.id === selectedId)?.name}
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5"
                onClick={onSync}
                disabled={syncPending}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncPending ? "animate-spin" : ""}`}
                />
                {syncPending ? "מסנכרן..." : "סנכרן"}
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** The GA property name, else the account name, else the table name. */
function gaTableLabel(table: LinkedTable) {
  const settings = table.integration_settings as
    { propertyName?: string; accountName?: string } | null | undefined;
  return settings?.propertyName || settings?.accountName || table.name;
}
