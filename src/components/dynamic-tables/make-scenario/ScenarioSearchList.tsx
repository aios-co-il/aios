import { Check } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import type { MakeScenario } from "./makeScenarioTypes";

/** Searchable list of the team's scenarios. */
export function ScenarioSearchList({
  scenarioId,
  scenarios,
  search,
  onSearch,
  onPick,
}: {
  scenarioId: string;
  scenarios: Array<MakeScenario>;
  search: string;
  onSearch: (value: string) => void;
  onPick: (id: string) => void;
}) {
  const scenarioSearch = search;
  return (
    <Command>
      <CommandInput
        placeholder="חפש לפי שם..."
        value={scenarioSearch}
        onValueChange={onSearch}
      />
      <CommandList>
        <CommandEmpty>לא נמצאו סנריואים</CommandEmpty>
        <CommandGroup>
          {scenarios
            .filter(
              (scenario) =>
                scenario.name
                  .toLowerCase()
                  .includes(scenarioSearch.toLowerCase()) ||
                String(scenario.id).includes(scenarioSearch),
            )
            .map((scenario) => (
              <CommandItem
                key={scenario.id}
                value={`${scenario.name} ${scenario.id}`}
                onSelect={() => {
                  onPick(String(scenario.id));
                }}
              >
                <Check
                  className={cn(
                    "ml-2 h-4 w-4",
                    scenarioId === String(scenario.id)
                      ? "opacity-100"
                      : "opacity-0",
                  )}
                />
                {scenario.name} (#{scenario.id})
              </CommandItem>
            ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
