import { format } from "date-fns";
import { he } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { isUsableDate } from "./taskDetailModel";

interface TaskDateFieldProps {
  label: string;
  value: Date | undefined;
  onChange: (date: Date | undefined) => void;
}

/** A labelled date button that opens a calendar. */
export function TaskDateField({ label, value, onChange }: TaskDateFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "w-full justify-start text-right h-9 bg-card",
              !isUsableDate(value) && "text-muted-foreground",
            )}
          >
            <CalendarIcon className="ms-2 h-4 w-4" />
            {isUsableDate(value)
              ? format(value, "dd/MM/yyyy", { locale: he })
              : "בחר"}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          portalled={false}
          className="w-auto p-0 z-[9999]"
          align="start"
        >
          <Calendar
            mode="single"
            selected={value}
            onSelect={onChange}
            initialFocus
            className="p-3 pointer-events-auto"
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
