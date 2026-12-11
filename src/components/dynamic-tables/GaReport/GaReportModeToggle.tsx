import { ShoppingCart, UserCheck } from "lucide-react";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { AnalyticsReportMode } from "@/lib/analyticsReportMode";

/** Props for {@link GaReportModeToggle}. */
interface GaReportModeToggleProps {
  reportMode: AnalyticsReportMode;
  onChange: (mode: AnalyticsReportMode) => void;
}

/** Switches the report between ecommerce and leads figures. */
export function GaReportModeToggle({
  reportMode,
  onChange,
}: GaReportModeToggleProps) {
  return (
    <div className="flex items-center gap-3">
      <Label className="text-sm font-medium">סוג דוח:</Label>
      <ToggleGroup
        type="single"
        value={reportMode}
        onValueChange={(v) => {
          if (v) {
            onChange(v as AnalyticsReportMode);
          }
        }}
      >
        <ToggleGroupItem
          value="ecommerce"
          className="gap-2 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
        >
          <ShoppingCart className="h-4 w-4" />
          איקומרס
        </ToggleGroupItem>
        <ToggleGroupItem
          value="leads"
          className="gap-2 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
        >
          <UserCheck className="h-4 w-4" />
          לידים
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
