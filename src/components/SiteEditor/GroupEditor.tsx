import type {
  Field,
  GroupField,
  VariantsField,
} from "@functions/_shared/site/fields.ts";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { emptyValue, isRecord } from "./emptyValue";
import { FieldEditor } from "./FieldEditor";

/**
 * The fields of a group, one under the other. For a variants field the value's tag picks the
 * group, and the tag itself is not editable: changing a section's type is adding a new section.
 */
export function GroupEditor(props: {
  field: GroupField | VariantsField;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const value = isRecord(props.value) ? props.value : {};
  const fields = fieldsOf(props.field, value);
  function set(key: string, next: unknown) {
    props.onChange({ ...value, [key]: next });
  }
  function remove(key: string) {
    props.onChange(
      Object.fromEntries(Object.entries(value).filter(([k]) => k !== key)),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {Object.entries(fields).map(([key, child]) => (
        <div key={key} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Label>{child.label}</Label>
            {child.optional && key in value && (
              <Button variant="ghost" size="sm" onClick={() => remove(key)}>
                הסרה
              </Button>
            )}
          </div>
          {key in value || !child.optional ? (
            <Nested field={child}>
              <FieldEditor
                field={child}
                value={value[key]}
                onChange={(next) => set(key, next)}
              />
            </Nested>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => set(key, emptyValue(child))}
            >
              הוספה
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}

/** The fields to show: a group's own, or the chosen variant's without its tag. */
function fieldsOf(
  field: GroupField | VariantsField,
  value: Record<string, unknown>,
): Record<string, Field> {
  if (field.kind === "group") {
    return field.fields;
  }
  const chosen = field.variants[String(value[field.tag])];
  return chosen ? chosen.fields : {};
}

/** Indents a group or list inside its parent. */
function Nested(props: { field: Field; children: React.ReactNode }) {
  const boxed = props.field.kind === "group" || props.field.kind === "list";
  return boxed ? (
    <div className="rounded-lg border p-3">{props.children}</div>
  ) : (
    <>{props.children}</>
  );
}
