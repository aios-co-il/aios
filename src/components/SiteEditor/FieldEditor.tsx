import type { Field } from "@functions/_shared/site/fields.ts";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { GroupEditor } from "./GroupEditor";
import { ListEditor } from "./ListEditor";

export interface FieldEditorProps {
  field: Field;
  value: unknown;
  onChange: (value: unknown) => void;
}

/** The control for one field of the schema; groups and lists recurse into their fields. */
export function FieldEditor({ field, value, onChange }: FieldEditorProps) {
  switch (field.kind) {
    case "group":
    case "variants":
      return <GroupEditor field={field} value={value} onChange={onChange} />;
    case "list":
      return <ListEditor field={field} value={value} onChange={onChange} />;
    case "toggle":
      return <Switch checked={value === true} onCheckedChange={onChange} />;
    case "number":
      return (
        <Input
          type="number"
          dir="ltr"
          min={field.min}
          max={field.max}
          step={field.step}
          value={typeof value === "number" ? value : field.min}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      );
    case "choice":
      return (
        <select
          className="h-10 w-full rounded-md border bg-background px-3"
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
        >
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );
    case "color":
      return <ColorInput value={String(value ?? "")} onChange={onChange} />;
    case "markdown":
      return <TextInput value={value} onChange={onChange} rows={14} />;
    case "text":
      return field.multiline ? (
        <TextInput value={value} onChange={onChange} rows={4} max={field.max} />
      ) : (
        <Input
          value={String(value ?? "")}
          maxLength={field.max}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    default:
      // slug, href and media: addresses and names, typed left to right.
      return (
        <Input
          dir="ltr"
          value={String(value ?? "")}
          placeholder={field.kind === "media" ? "/landing/… או media:…" : ""}
          onChange={(event) => onChange(event.target.value)}
        />
      );
  }
}

/** A multi-line text box. */
function TextInput(props: {
  value: unknown;
  onChange: (value: string) => void;
  rows: number;
  max?: number;
}) {
  return (
    <Textarea
      rows={props.rows}
      maxLength={props.max}
      value={String(props.value ?? "")}
      onChange={(event) => props.onChange(event.target.value)}
    />
  );
}

/** A color swatch with its hex value beside it. */
function ColorInput(props: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        className="h-10 w-14 cursor-pointer rounded border"
        value={props.value}
        onChange={(event) => props.onChange(event.target.value.toUpperCase())}
      />
      <Input
        dir="ltr"
        className="w-32"
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </div>
  );
}
