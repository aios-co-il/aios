import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ManualLeadForm } from "./ManualLeadForm";
import { SelectLeadsTab } from "./SelectLeadsTab";
import type { InputMode, ManualLeadInput } from "./types";

interface TestFlowTabsProps {
  inputMode: InputMode;
  onInputModeChange: (mode: InputMode) => void;
  select: Parameters<typeof SelectLeadsTab>[0];
  manualData: ManualLeadInput;
  onManualChange: (update: (prev: ManualLeadInput) => ManualLeadInput) => void;
  canRunManual: boolean;
}

/** Pick leads from the CRM, or type one in by hand. */
export function TestFlowTabs(props: TestFlowTabsProps) {
  return (
    <Tabs
      value={props.inputMode}
      onValueChange={(v) => props.onInputModeChange(v as InputMode)}
      className="w-full"
    >
      <TabsList className="w-full grid grid-cols-2">
        <TabsTrigger value="select">בחירה מהמאגר</TabsTrigger>
        <TabsTrigger value="manual">הזנה ידנית</TabsTrigger>
      </TabsList>

      <TabsContent value="select" className="space-y-4 mt-3">
        <SelectLeadsTab {...props.select} />
      </TabsContent>

      <TabsContent value="manual" className="space-y-3 mt-3">
        <ManualLeadForm
          value={props.manualData}
          onChange={props.onManualChange}
          canRun={props.canRunManual}
        />
      </TabsContent>
    </Tabs>
  );
}
