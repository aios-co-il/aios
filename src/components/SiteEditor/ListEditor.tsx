import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { ListField } from "@functions/_shared/site/fields.ts";
import { Button } from "@/components/ui/button";
import { emptyValue } from "./emptyValue";
import { FieldEditor } from "./FieldEditor";
import { moveItem } from "./moveItem";

/** The entries of a list, each with its own controls, kept between the list's min and max. */
export function ListEditor(props: {
  field: ListField;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const items = Array.isArray(props.value) ? props.value : [];
  const { field } = props;
  function set(index: number, next: unknown) {
    props.onChange(items.map((item, at) => (at === index ? next : item)));
  }

  return (
    <div className="flex flex-col gap-3">
      {items.map((item, index) => (
        <div key={index} className="flex flex-col gap-2 border-s-2 ps-3">
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="הזזה למעלה"
              disabled={index === 0}
              onClick={() => props.onChange(moveItem(items, index, -1))}
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="הזזה למטה"
              disabled={index === items.length - 1}
              onClick={() => props.onChange(moveItem(items, index, 1))}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="מחיקה"
              disabled={items.length <= field.min}
              onClick={() =>
                props.onChange(items.filter((_, at) => at !== index))
              }
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
          <FieldEditor
            field={field.item}
            value={item}
            onChange={(next) => set(index, next)}
          />
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={items.length >= field.max}
        onClick={() => props.onChange([...items, emptyValue(field.item)])}
      >
        <Plus className="me-1 h-4 w-4" />
        הוספת {field.item.label}
      </Button>
    </div>
  );
}
