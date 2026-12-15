import type { WheelEvent } from "react";
import { Checkbox } from "@/components/ui/checkbox";

export interface MultiSelectOption {
  id: string;
  label: string;
  /** Draws a color dot before the label, even when `color` is unset. */
  dot: boolean;
  color?: string;
}

interface MultiSelectOptionsProps {
  selected: Array<string>;
  /** Label of the "none" option, listed first; omitted means no such option. */
  noneLabel?: string;
  options: Array<MultiSelectOption>;
  emptyText: string;
  onToggle: (id: string) => void;
}

const rowClass =
  "flex items-center gap-2 p-2 rounded-md cursor-pointer hover:bg-accent";

/** Scrolls the list itself, so the wheel works inside the dialog's popover. */
function handleScrollWheel(e: WheelEvent<HTMLDivElement>) {
  e.stopPropagation();
  const target = e.currentTarget;
  target.scrollTop += e.deltaY;
}

/** The checkbox rows of a multi-select filter. */
export function MultiSelectOptions({
  selected,
  noneLabel,
  options,
  emptyText,
  onToggle,
}: MultiSelectOptionsProps) {
  return (
    <div className="max-h-[200px] overflow-y-auto" onWheel={handleScrollWheel}>
      <div className="p-2 space-y-1">
        {noneLabel !== undefined && (
          <label className={rowClass}>
            <Checkbox
              checked={selected.includes("none")}
              onCheckedChange={() => onToggle("none")}
            />
            <span>{noneLabel}</span>
          </label>
        )}
        {options.map((option) => (
          <label key={option.id} className={rowClass}>
            <Checkbox
              checked={selected.includes(option.id)}
              onCheckedChange={() => onToggle(option.id)}
            />
            {option.dot && (
              <div
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: option.color }}
              />
            )}
            <span>{option.label}</span>
          </label>
        ))}
        {options.length === 0 && (
          <div className="text-center text-muted-foreground py-2">
            {emptyText}
          </div>
        )}
      </div>
    </div>
  );
}
