import { RotateCcw } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DEFAULT_TAG_ID } from "./syncJobTypes";
import type { ManyChatSyncState } from "./useManyChatSync";

/** The tag to add and the reset-first option. */
export function SyncOptions({ sync }: { sync: ManyChatSyncState }) {
  return (
    <>
      <div className="space-y-2">
        <Label>בחר טאג להוספה</Label>
        <Select
          value={sync.selectedTagId}
          onValueChange={sync.setSelectedTagId}
          disabled={sync.isJobRunning}
        >
          <SelectTrigger>
            <SelectValue placeholder="בחר טאג" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={DEFAULT_TAG_ID}>ליד חדש (ברירת מחדל)</SelectItem>
            {sync.tags?.map((tag) => (
              <SelectItem key={tag.id} value={String(tag.id)}>
                {tag.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center space-x-2 space-x-reverse">
        <Checkbox
          id="resetBeforeSync"
          checked={sync.resetBeforeSync}
          onCheckedChange={(checked) =>
            sync.setResetBeforeSync(checked === true)
          }
          disabled={sync.isJobRunning}
        />
        <Label htmlFor="resetBeforeSync" className="text-sm cursor-pointer">
          <RotateCcw className="h-4 w-4 inline ml-1" />
          איפוס כל הלידים לפני סנכרון (כולל קונפליקטים)
        </Label>
      </div>
    </>
  );
}
