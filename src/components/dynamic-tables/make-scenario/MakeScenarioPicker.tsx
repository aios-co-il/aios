import { useState } from "react";
import { ChevronsUpDown, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { MakeScenario } from "./makeScenarioTypes";
import { ScenarioSearchList } from "./ScenarioSearchList";

/** Picker props: the chosen id and the scenarios Make.com listed. */
interface MakeScenarioPickerProps {
  scenarioId: string;
  onChange: (id: string) => void;
  scenarios: Array<MakeScenario>;
  loading: boolean;
}

/** The scenario field: a list from Make.com when it has any, else a free id. */
export function MakeScenarioPicker({
  scenarioId,
  onChange,
  scenarios,
  loading,
}: MakeScenarioPickerProps) {
  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [scenarioSearch, setScenarioSearch] = useState("");
  let field = (
    <Input
      value={scenarioId}
      onChange={(e) => onChange(e.target.value)}
      placeholder="הזן את ה-Scenario ID מ-Make.com"
      className="flex-1"
    />
  );
  if (loading) {
    field = (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <RefreshCw className="h-4 w-4 animate-spin" />
        טוען סנריואים...
      </div>
    );
  } else if (scenarios.length > 0) {
    field = (
      <Popover open={scenarioOpen} onOpenChange={setScenarioOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={scenarioOpen}
            className="flex-1 justify-between"
          >
            {scenarioId
              ? scenarios.find((s) => String(s.id) === scenarioId)?.name ||
                `סנריו #${scenarioId}`
              : "בחר סנריו מ-Make.com"}
            <ChevronsUpDown className="mr-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[400px] p-0" align="start">
          <ScenarioSearchList
            scenarioId={scenarioId}
            scenarios={scenarios}
            search={scenarioSearch}
            onSearch={setScenarioSearch}
            onPick={(id) => {
              onChange(id);
              setScenarioOpen(false);
              setScenarioSearch("");
            }}
          />
        </PopoverContent>
      </Popover>
    );
  }
  return (
    <div className="space-y-2">
      <Label>Scenario ID</Label>
      <div className="flex gap-2">{field}</div>
    </div>
  );
}
