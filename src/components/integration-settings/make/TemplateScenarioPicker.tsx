import { useState, type ReactNode } from "react";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import type { MakeScenario } from "./makeTypes";

interface TemplateScenarioPickerProps {
  label: string;
  placeholder: string;
  help: ReactNode;
  value: string;
  onChange: (scenarioId: string) => void;
  scenarios: Array<MakeScenario> | undefined;
  isLoading: boolean;
  disabled: boolean;
}

/** A searchable picker for the scenario the system clones per report table. */
export function TemplateScenarioPicker(props: TemplateScenarioPickerProps) {
  const { value, scenarios } = props;
  const [open, setOpen] = useState(false);
  const selectedName = value
    ? scenarios?.find((s) => s.id.toString() === value)?.name ||
      `Scenario #${value}`
    : props.placeholder;

  return (
    <div className="space-y-2 pt-4 border-t">
      <Label>{props.label}</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between"
            disabled={props.disabled}
          >
            {selectedName}
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[400px] p-0" align="start">
          <Command>
            <CommandInput placeholder="חפש סנריו..." />
            <CommandList>
              <CommandEmpty>
                {props.isLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-4 w-4 animate-spin ml-2" />
                    טוען סנריות...
                  </div>
                ) : (
                  "לא נמצאו סנריות"
                )}
              </CommandEmpty>
              <CommandGroup>
                {scenarios?.map((scenario) => (
                  <CommandItem
                    key={scenario.id}
                    value={`${scenario.name} ${scenario.id}`}
                    onSelect={() => {
                      props.onChange(scenario.id.toString());
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={`ml-2 h-4 w-4 ${
                        value === scenario.id.toString()
                          ? "opacity-100"
                          : "opacity-0"
                      }`}
                    />
                    <div className="flex flex-col">
                      <span>{scenario.name}</span>
                      <span className="text-xs text-muted-foreground">
                        ID: {scenario.id}
                      </span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <p className="text-xs text-muted-foreground">{props.help}</p>
    </div>
  );
}
