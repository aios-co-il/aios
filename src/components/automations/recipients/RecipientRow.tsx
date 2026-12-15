import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FieldOption } from "./FieldSelects";
import { RecipientValueEditor } from "./RecipientValueEditor";
import { TYPE_LABELS, defaultForType, type Recipient } from "./recipientTypes";

/** One recipient: its type picker, remove button and value editor. */
export function RecipientRow({
  tenantId,
  availableFields,
  value,
  onChange,
  onRemove,
  canRemove,
}: {
  tenantId: string | undefined;
  availableFields: Array<FieldOption>;
  value: Recipient;
  onChange: (next: Recipient) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  return (
    <div className="rounded-lg border bg-muted/20 p-2 space-y-2">
      <div className="flex items-center gap-2">
        <Select
          value={value.type}
          onValueChange={(v) =>
            onChange(defaultForType(v as Recipient["type"]))
          }
        >
          <SelectTrigger className="text-right flex-1 h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(TYPE_LABELS) as Array<Recipient["type"]>).map((t) => (
              <SelectItem key={t} value={t}>
                {TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canRemove && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onRemove}
            className="h-9 w-9 text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
      <RecipientValueEditor
        tenantId={tenantId}
        availableFields={availableFields}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}
