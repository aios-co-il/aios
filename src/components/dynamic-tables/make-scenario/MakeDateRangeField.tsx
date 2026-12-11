import { useState } from "react";
import { format } from "date-fns";
import { he } from "date-fns/locale";
import { Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { MakeOptionSelect } from "./MakeOptionSelect";
import { dateRangeOptions } from "./makeSyncOptions";
import type { MakeScenarioForm } from "./useMakeScenarioForm";

/** One custom-range date button with its calendar popover. */
function CustomDatePicker({
  open,
  onOpenChange,
  value,
  placeholder,
  onPick,
  isDisabled,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Date | undefined;
  placeholder: string;
  onPick: (date: Date | undefined) => void;
  isDisabled: (date: Date) => boolean;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="flex-1 justify-start">
          <Calendar className="ml-2 h-4 w-4" />
          {value ? format(value, "dd/MM/yyyy") : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <CalendarComponent
          mode="single"
          selected={value}
          onSelect={(date) => {
            onPick(date);
            onOpenChange(false);
          }}
          locale={he}
          disabled={isDisabled}
        />
      </PopoverContent>
    </Popover>
  );
}

/** The sync window: a preset, or two dates when "custom" is chosen. */
export function MakeDateRangeField({ form }: { form: MakeScenarioForm }) {
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const { customStartDate, customEndDate } = form;
  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-2">
        <Calendar className="h-4 w-4" />
        טווח תאריכים לסנכרון
      </Label>
      <MakeOptionSelect
        value={form.syncDateRange}
        onChange={form.setSyncDateRange}
        options={dateRangeOptions}
      />
      {form.syncDateRange === "custom" && (
        <div className="flex gap-2 mt-2">
          <CustomDatePicker
            open={showStartDatePicker}
            onOpenChange={setShowStartDatePicker}
            value={customStartDate}
            placeholder="מתאריך"
            onPick={form.setCustomStartDate}
            isDisabled={(date) => date > new Date()}
          />
          <CustomDatePicker
            open={showEndDatePicker}
            onOpenChange={setShowEndDatePicker}
            value={customEndDate}
            placeholder="עד תאריך"
            onPick={form.setCustomEndDate}
            isDisabled={(date) =>
              date > new Date() ||
              (customStartDate ? date < customStartDate : false)
            }
          />
        </div>
      )}
    </div>
  );
}
