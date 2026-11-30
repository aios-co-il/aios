import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLeadTagOptions } from "./useLeadTagOptions";

/** Multi-select of the tenant's tags, with an inline "new tag" field. */
export default function LeadTagPicker({
  tenantId,
  value,
  onChange,
}: {
  tenantId: string | undefined;
  value: Array<string>;
  onChange: (ids: Array<string>) => void;
}) {
  const { tags, isLoading, createTag } = useLeadTagOptions(tenantId);
  const [newTagName, setNewTagName] = useState("");

  function toggle(id: string, checked: boolean) {
    onChange(checked ? [...value, id] : value.filter((v) => v !== id));
  }

  function handleCreate() {
    const name = newTagName.trim();
    if (!name) {
      return;
    }
    const existing = tags.find(
      (t) => t.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (existing) {
      if (!value.includes(existing.id)) {
        onChange([...value, existing.id]);
      }
      setNewTagName("");
      return;
    }
    createTag.mutate(name, {
      onSuccess: (id) => {
        onChange([...value, id]);
        setNewTagName("");
      },
      onError: (err) => {
        console.error("[LeadTagPicker] create tag failed", err);
        toast.error("שגיאה ביצירת התגית");
      },
    });
  }

  return (
    <div className="space-y-2">
      <Label className="text-right block">תגיות להוספה</Label>
      <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
        {isLoading && (
          <p className="text-xs text-muted-foreground">טוען תגיות...</p>
        )}
        {!isLoading && tags.length === 0 && (
          <p className="text-xs text-muted-foreground">
            אין תגיות בארגון. צור תגית חדשה למטה.
          </p>
        )}
        {tags.map((tag) => (
          <label
            key={tag.id}
            className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-muted"
          >
            <Checkbox
              checked={value.includes(tag.id)}
              onCheckedChange={(checked) => toggle(tag.id, checked === true)}
            />
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: tag.color }}
            />
            <span className="text-sm">{tag.name}</span>
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          value={newTagName}
          onChange={(e) => setNewTagName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleCreate();
            }
          }}
          placeholder="שם תגית חדשה"
          className="text-right"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCreate}
          disabled={!newTagName.trim() || createTag.isPending}
        >
          <Plus className="ml-1 h-4 w-4" />
          צור
        </Button>
      </div>
    </div>
  );
}
