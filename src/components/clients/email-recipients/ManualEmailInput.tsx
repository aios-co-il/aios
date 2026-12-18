import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";

interface ManualEmailInputProps {
  value: string;
  onValueChange: (value: string) => void;
  onAdd: () => void;
}

/** A field and button for adding an email that is not in the list. */
export function ManualEmailInput({
  value,
  onValueChange,
  onAdd,
}: ManualEmailInputProps) {
  return (
    <div className="border-t p-2 space-y-1.5 bg-muted/30">
      <div className="text-[10px] font-medium text-muted-foreground px-1">
        הוסף נמען ידנית
      </div>
      <div className="flex gap-1">
        <Input
          type="email"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onAdd();
            }
          }}
          placeholder="example@email.com"
          className="h-7 text-xs flex-1"
        />
        <Button
          size="sm"
          variant="secondary"
          className="h-7 px-2"
          onClick={onAdd}
          disabled={!value.trim()}
        >
          <Plus className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}
