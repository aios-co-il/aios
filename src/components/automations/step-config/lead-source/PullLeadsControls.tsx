import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** The pull range and the button that pulls the form's recent leads. */
export function PullLeadsControls({
  range,
  onRangeChange,
  fetching,
  onPull,
}: {
  range: string;
  onRangeChange: (range: string) => void;
  fetching: boolean;
  onPull: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Select value={range} onValueChange={onRangeChange}>
          <SelectTrigger className="text-right text-xs h-8 flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="today">היום</SelectItem>
            <SelectItem value="yesterday">אתמול</SelectItem>
            <SelectItem value="last_week">שבוע אחרון</SelectItem>
            <SelectItem value="all">הכל</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 shrink-0"
          onClick={onPull}
          disabled={fetching}
        >
          {fetching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          משוך לידים
        </Button>
      </div>
    </div>
  );
}
