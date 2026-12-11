import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** "Clear selection" at the bottom of a multi-select filter. */
export function ClearSelectionButton({ onClear }: { onClear: () => void }) {
  return (
    <div className="p-2 border-t">
      <Button variant="ghost" size="sm" className="w-full" onClick={onClear}>
        <X className="h-4 w-4 ml-2" />
        נקה בחירה
      </Button>
    </div>
  );
}
