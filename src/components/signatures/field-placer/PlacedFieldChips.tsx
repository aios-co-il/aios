import { X } from "lucide-react";
import { isFieldRequired } from "@/lib/signatureFieldGuide";
import {
  type DocumentField,
  getFieldPlacerLabel,
} from "../signatureFieldTypes";
import { SelectedFieldControls } from "./SelectedFieldControls";

/** One chip per placed field, on any page, and the selected field's controls. */
export function PlacedFieldChips(props: {
  fields: Array<DocumentField>;
  selectedFieldId: string | null;
  colorOf: (recipientIndex?: number) => string;
  onSelect: (field: DocumentField) => void;
  onRemove: (fieldId: string) => void;
  onNudge: (fieldId: string, delta: number) => void;
  onToggleRequired: (fieldId: string) => void;
  onUpdate: (fieldId: string, patch: Partial<DocumentField>) => void;
}) {
  const { fields, selectedFieldId } = props;
  if (fields.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap gap-2 items-center">
      {fields.map((f) => (
        <button
          key={f.id}
          type="button"
          className={`flex items-center gap-1 text-xs border rounded px-2 py-1 transition-colors ${
            selectedFieldId === f.id ? "border-primary bg-primary/10" : ""
          }`}
          onClick={() => props.onSelect(f)}
        >
          <div
            className="w-2 h-2 rounded"
            style={{ backgroundColor: props.colorOf(f.recipient_index) }}
          />
          <span>{f.label || getFieldPlacerLabel(f.type)}</span>
          <span className="text-muted-foreground">
            ע{f.position.page ?? 1}
            {isFieldRequired(f) ? " · חובה" : ""}
          </span>
          <X
            className="h-3 w-3 text-destructive hover:opacity-80"
            onClick={(e) => {
              e.stopPropagation();
              props.onRemove(f.id);
            }}
          />
        </button>
      ))}
      {selectedFieldId && (
        <SelectedFieldControls
          selectedFieldId={selectedFieldId}
          selectedField={fields.find((f) => f.id === selectedFieldId)}
          onNudge={props.onNudge}
          onToggleRequired={props.onToggleRequired}
          onUpdate={props.onUpdate}
        />
      )}
    </div>
  );
}
