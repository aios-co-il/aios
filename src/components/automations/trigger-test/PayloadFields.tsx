import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { FieldDef, TestPayload } from "./types";

interface PayloadFieldsProps {
  isJsonOnly: boolean;
  fieldDefs: Array<FieldDef>;
  payload: TestPayload;
  jsonError: string | null;
  onFieldChange: (key: string, value: string) => void;
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldDef;
  value: string;
  onChange: (value: string) => void;
}) {
  if (field.type === "textarea") {
    return (
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.placeholder}
        className="text-right min-h-[80px] resize-none text-sm"
      />
    );
  }
  if (field.type === "select") {
    return (
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="text-right">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {field.options?.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }
  return (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.placeholder}
      className="text-right text-sm"
    />
  );
}

/** Typed-in trigger data: one JSON box for webhook triggers, else one input per field. */
export function PayloadFields(props: PayloadFieldsProps) {
  const { payload, onFieldChange } = props;
  return (
    <div className="space-y-4">
      {props.isJsonOnly ? (
        <div className="space-y-2">
          <Label className="text-right block">JSON Payload</Label>
          <Textarea
            value={JSON.stringify(payload, null, 2)}
            onChange={(e) => onFieldChange("_json_payload", e.target.value)}
            placeholder='{"contact_name": "ישראל ישראלי"}'
            className="font-mono text-xs min-h-[140px] text-left"
            dir="ltr"
          />
          {props.jsonError && (
            <p className="text-xs text-destructive">{props.jsonError}</p>
          )}
        </div>
      ) : (
        props.fieldDefs.map((field) => (
          <div key={field.key} className="space-y-1.5">
            <Label className="text-right block text-sm">{field.label}</Label>
            <FieldInput
              field={field}
              value={String(payload[field.key] ?? "")}
              onChange={(value) => onFieldChange(field.key, value)}
            />
          </div>
        ))
      )}
    </div>
  );
}
