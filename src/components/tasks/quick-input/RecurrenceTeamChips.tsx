import { Repeat, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { TaskRecurrenceFields } from "../TaskRecurrenceFields";
import { chipClass } from "./chipClass";
import { TeamCommand } from "./OptionCommand";
import type { QuickTaskInputModel } from "./useQuickTaskInput";

interface ChipsProps {
  model: QuickTaskInputModel;
  showTeam: boolean;
}

/** The recurrence chip and, with a campaigner list, the extra-people chip. */
export function RecurrenceTeamChips({ model, showTeam }: ChipsProps) {
  const { form } = model;
  const teamCount = form.collaboratorIds.length;
  return (
    <>
      <Popover modal={false}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              chipClass(Boolean(form.recurrence.frequency)),
              "max-w-[180px]",
            )}
          >
            <Repeat className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {model.recurrenceLabel || "משימה חוזרת"}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[280px] p-3 z-50"
          align="start"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <p className="text-xs font-medium mb-2">משימה חוזרת</p>
          <TaskRecurrenceFields
            compact
            value={form.recurrence}
            onChange={form.setRecurrence}
          />
        </PopoverContent>
      </Popover>
      {showTeam && (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn(chipClass(teamCount > 0), "max-w-[150px]")}
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {teamCount > 0 ? `${teamCount} בצוות` : "הוסף אנשים"}
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[240px] p-2 z-50" align="start">
            <p className="text-[11px] text-muted-foreground px-1 pb-1">
              אנשים נוספים על המשימה
            </p>
            <TeamCommand
              search={form.teamSearch}
              onSearch={form.setTeamSearch}
              items={model.teamOptions}
              selectedIds={form.collaboratorIds}
              onToggle={form.toggleCollaborator}
            />
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}
