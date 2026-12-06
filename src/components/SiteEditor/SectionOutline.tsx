import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { EditableSection } from "./sectionEdits";

/** The page's sections in order, each with move, show/hide, duplicate and delete. */
export function SectionOutline(props: {
  sections: Array<EditableSection>;
  labels: Record<string, string>;
  selected: number;
  onSelect: (index: number) => void;
  onMove: (index: number, offset: number) => void;
  onToggleHidden: (index: number) => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
}) {
  return (
    <ol className="flex flex-col gap-1">
      {props.sections.map((section, index) => (
        <li
          key={`${section.id}-${index}`}
          className={cn(
            "flex items-center gap-1 rounded-md border px-2 py-1",
            index === props.selected && "border-primary bg-primary/5",
            section.hidden && "opacity-60",
          )}
        >
          <button
            type="button"
            className="flex-1 truncate text-start text-sm"
            onClick={() => props.onSelect(index)}
          >
            <span className="font-medium">
              {props.labels[section.type] ?? section.type}
            </span>
            <span className="ms-2 text-muted-foreground" dir="ltr">
              #{section.id}
            </span>
          </button>
          <IconButton
            label="למעלה"
            disabled={index === 0}
            onClick={() => props.onMove(index, -1)}
          >
            <ArrowUp className="h-4 w-4" />
          </IconButton>
          <IconButton
            label="למטה"
            disabled={index === props.sections.length - 1}
            onClick={() => props.onMove(index, 1)}
          >
            <ArrowDown className="h-4 w-4" />
          </IconButton>
          <IconButton
            label={section.hidden ? "הצגה" : "הסתרה"}
            onClick={() => props.onToggleHidden(index)}
          >
            {section.hidden ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </IconButton>
          <IconButton label="שכפול" onClick={() => props.onDuplicate(index)}>
            <Copy className="h-4 w-4" />
          </IconButton>
          <IconButton
            label="מחיקה"
            disabled={props.sections.length <= 1}
            onClick={() => props.onDelete(index)}
          >
            <Trash2 className="h-4 w-4" />
          </IconButton>
        </li>
      ))}
    </ol>
  );
}

/** A small button that shows only an icon and names its action for screen readers. */
function IconButton(props: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-7 w-7"
      aria-label={props.label}
      title={props.label}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </Button>
  );
}
