/** A toolbar button that opens a list of choices for the selected clients. */
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type Choice = { key: string; content: ReactNode; onPick: () => void };

/** The trigger shows `icon` and `label`; each choice runs `onPick` when clicked. */
export function BulkPickPopover(props: {
  icon: ReactNode;
  label: string;
  choices: Array<Choice>;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="ghost">
          {props.icon}
          {props.label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-2" align="start" dir="rtl">
        <div className="space-y-1">
          {props.choices.map((choice) => (
            <div
              key={choice.key}
              className="flex items-center gap-2 p-2 rounded-md hover:bg-muted cursor-pointer"
              onClick={choice.onPick}
            >
              {choice.content}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
