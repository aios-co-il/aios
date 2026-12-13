import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Minus, Plus } from "lucide-react";
import { isFieldRequired } from "@/lib/signatureFieldGuide";
import {
  type DocumentField,
  isSignatureFieldType,
} from "../signatureFieldTypes";
import { SignatureFillFieldSettings } from "../SignatureFillFieldSettings";

/** Size buttons, the required switch and, for fill fields, their settings. */
export function SelectedFieldControls(props: {
  selectedFieldId: string;
  selectedField: DocumentField | undefined;
  onNudge: (fieldId: string, delta: number) => void;
  onToggleRequired: (fieldId: string) => void;
  onUpdate: (fieldId: string, patch: Partial<DocumentField>) => void;
}) {
  const { selectedFieldId, selectedField } = props;
  return (
    <div className="flex items-center gap-2 mr-auto">
      <span className="text-xs text-muted-foreground">גודל:</span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-7 w-7 p-0"
        title="הקטן"
        onClick={() => props.onNudge(selectedFieldId, -0.5)}
      >
        <Minus className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-7 w-7 p-0"
        title="הגדל"
        onClick={() => props.onNudge(selectedFieldId, 0.5)}
      >
        <Plus className="h-3.5 w-3.5" />
      </Button>
      <label className="flex items-center gap-1.5 text-xs mr-2 cursor-pointer">
        <Switch
          checked={isFieldRequired(selectedField ?? { required: false })}
          onCheckedChange={() => props.onToggleRequired(selectedFieldId)}
        />
        <span>
          {isFieldRequired(selectedField ?? { required: false })
            ? "שדה חובה"
            : "לא חובה"}
        </span>
      </label>
      {selectedField && !isSignatureFieldType(selectedField.type) && (
        <SignatureFillFieldSettings
          field={selectedField}
          onChange={(patch) => props.onUpdate(selectedField.id, patch)}
        />
      )}
    </div>
  );
}
