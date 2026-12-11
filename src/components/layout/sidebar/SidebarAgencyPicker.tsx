import { Building2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAgency } from "@/contexts/AgencyContext";

/** The agency picker, shown on mobile where the header has no room for it. */
export function SidebarAgencyPicker() {
  const { selectedAgency, setSelectedAgency, agencies } = useAgency();
  if (!agencies || agencies.length === 0) {
    return null;
  }
  return (
    <Select value={selectedAgency} onValueChange={setSelectedAgency}>
      <SelectTrigger className="h-8 w-full gap-2 border-0 shadow-none focus:ring-0 bg-sidebar-accent/35 text-xs text-sidebar-foreground">
        <Building2 className="h-3.5 w-3.5 shrink-0 opacity-80" />
        <SelectValue placeholder="בחר סוכנות" />
      </SelectTrigger>
      <SelectContent
        className="bg-popover border border-border shadow-lg z-[9999]"
        position="popper"
        sideOffset={4}
        align="start"
        side="bottom"
      >
        {agencies.length > 1 && (
          <SelectItem value="all">כל הסוכנויות</SelectItem>
        )}
        {agencies.map((agency) => (
          <SelectItem key={agency.id} value={agency.id}>
            {agency.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
