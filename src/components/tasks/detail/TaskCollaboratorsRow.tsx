import { Check, UserPlus, Users, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { personInitials, type TaskDetailTask } from "./taskDetailModel";
import type { TaskDetailState } from "./useTaskDetail";

/** The task's collaborators, with remove buttons and an add picker. */
export function TaskCollaboratorsRow({
  detail,
  task,
}: {
  detail: TaskDetailState;
  task: TaskDetailTask;
}) {
  const { collaborators } = detail;
  const primaryAssigneeId =
    detail.form.assignedCampaignerId || task.campaigner_id || "";
  const availableCollaborators = detail.campaigners?.filter(
    (c) =>
      c.id !== primaryAssigneeId &&
      !collaborators?.some((col) => col.campaigner_id === c.id),
  );

  return (
    <div className="flex items-start gap-2 py-1.5 border-t">
      <div className="w-14 shrink-0 flex items-center gap-1 text-[11px] text-muted-foreground pt-1">
        <Users className="h-3 w-3" />
        צוות
      </div>
      <div className="flex-1 flex flex-wrap items-center gap-1">
        {collaborators?.map((col) => {
          const name =
            (col.campaigners as { full_name?: string } | null)?.full_name ||
            "איש צוות";
          return (
            <Badge
              key={col.id}
              variant="secondary"
              className="gap-1 pr-1 h-6 text-[10px]"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary/15 text-[8px] font-bold">
                {personInitials(name)}
              </span>
              {name}
              <button
                type="button"
                className="hover:text-destructive"
                onClick={() => detail.removeCollaborator.mutate(col.id)}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          );
        })}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-6 gap-1 rounded-full text-[10px] bg-card px-2"
            >
              <UserPlus className="h-3 w-3" />
              הוסף
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[250px] p-0 z-50" align="start">
            <Command>
              <CommandInput placeholder="חיפוש איש צוות..." />
              <CommandList>
                <CommandEmpty>לא נמצא</CommandEmpty>
                <CommandGroup>
                  {availableCollaborators?.map((c) => (
                    <CommandItem
                      key={c.id}
                      value={c.full_name}
                      onSelect={() => detail.addCollaborator.mutate(c.id)}
                    >
                      <Check className="h-4 w-4 ms-2 opacity-0" />
                      {c.full_name}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
