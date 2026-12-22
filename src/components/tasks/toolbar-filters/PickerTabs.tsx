import { Button } from "@/components/ui/button";

export type PickerTab = "client" | "lead";

/** Switches the picker between clients and leads. */
export function PickerTabs({
  tab,
  onChange,
}: {
  tab: PickerTab;
  onChange: (tab: PickerTab) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1 p-2 border-b bg-muted/30">
      <Button
        type="button"
        size="sm"
        variant={tab === "client" ? "default" : "ghost"}
        className="h-8 text-xs"
        onClick={() => onChange("client")}
      >
        לקוח
      </Button>
      <Button
        type="button"
        size="sm"
        variant={tab === "lead" ? "default" : "ghost"}
        className="h-8 text-xs"
        onClick={() => onChange("lead")}
      >
        ליד
      </Button>
    </div>
  );
}
