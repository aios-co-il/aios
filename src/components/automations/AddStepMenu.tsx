import { Fragment } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { STEP_GROUPS } from "./add-step/stepGroups";
import type { FlowNodeData } from "./FlowNode";

interface AddStepMenuProps {
  onAdd: (stepType: FlowNodeData["step_type"]) => void;
  label?: string;
}

/** The "add step" button and its menu of step types, by section. */
export function AddStepMenu({ onAdd, label }: AddStepMenuProps) {
  return (
    <DropdownMenu dir="rtl">
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 h-8">
          <Plus className="h-3.5 w-3.5" />
          {label || "הוסף צעד"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {STEP_GROUPS.map((group, index) => (
          <Fragment key={group.title}>
            {index > 0 && <DropdownMenuSeparator />}
            <DropdownMenuLabel className="text-[11px] text-muted-foreground font-semibold uppercase tracking-wider px-2 py-1">
              {group.title}
            </DropdownMenuLabel>
            {group.steps.map((step) => (
              <DropdownMenuItem
                key={step.type}
                onClick={() => onAdd(step.type)}
                className="gap-2.5 cursor-pointer"
              >
                <div className={step.iconBox}>{step.icon}</div>
                <span className="text-sm">{step.label}</span>
              </DropdownMenuItem>
            ))}
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
