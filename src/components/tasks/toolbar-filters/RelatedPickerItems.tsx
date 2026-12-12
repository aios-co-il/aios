import { Check } from "lucide-react";
import { CommandGroup, CommandItem } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import type { TaskRelatedKind } from "@/lib/taskFilters";
import {
  leadDateLabel,
  leadDisplayName,
  type TaskRelatedPick,
  type ToolbarLead,
} from "./relatedLabels";

function CheckMark({ on }: { on: boolean }) {
  return (
    <Check
      className={cn("h-3.5 w-3.5 ms-1", on ? "opacity-100" : "opacity-0")}
    />
  );
}

interface ItemsProps {
  relatedKind: TaskRelatedKind;
  relatedId: string;
  onPick: (value: TaskRelatedPick) => void;
}

/** "All" and "not linked". */
export function FixedRelatedItems({ relatedKind, onPick }: ItemsProps) {
  return (
    <CommandGroup>
      <CommandItem
        value="all-related"
        onSelect={() =>
          onPick({ relatedKind: "all", relatedId: "", relatedLabel: "" })
        }
      >
        <CheckMark on={relatedKind === "all"} />
        הכל
      </CommandItem>
      <CommandItem
        value="none-related"
        onSelect={() =>
          onPick({
            relatedKind: "none",
            relatedId: "",
            relatedLabel: "ללא שיוך",
          })
        }
      >
        <CheckMark on={relatedKind === "none"} />
        ללא שיוך
      </CommandItem>
    </CommandGroup>
  );
}

export function ClientItems({
  relatedKind,
  relatedId,
  onPick,
  clients,
}: ItemsProps & { clients: Array<{ id: string; name: string }> }) {
  return (
    <CommandGroup heading="לקוחות">
      {clients.map((client) => (
        <CommandItem
          key={client.id}
          value={`client ${client.id} ${client.name}`}
          onSelect={() =>
            onPick({
              relatedKind: "client",
              relatedId: client.id,
              relatedLabel: client.name,
            })
          }
        >
          <CheckMark on={relatedKind === "client" && relatedId === client.id} />
          <span className="truncate">{client.name}</span>
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

export function LeadItems({
  relatedKind,
  relatedId,
  onPick,
  leads,
}: ItemsProps & { leads: Array<ToolbarLead> }) {
  return (
    <CommandGroup heading="לידים לפי תאריך">
      {leads.map((lead) => {
        const name = leadDisplayName(lead);
        const dateLabel = leadDateLabel(lead.created_at);
        return (
          <CommandItem
            key={lead.id}
            value={`lead ${lead.id} ${name} ${lead.contact_name || ""}`}
            onSelect={() =>
              onPick({
                relatedKind: "lead",
                relatedId: lead.id,
                relatedLabel: name,
              })
            }
          >
            <CheckMark on={relatedKind === "lead" && relatedId === lead.id} />
            <span className="truncate flex-1">{name}</span>
            {dateLabel && (
              <span className="text-[10px] text-muted-foreground shrink-0">
                {dateLabel}
              </span>
            )}
          </CommandItem>
        );
      })}
    </CommandGroup>
  );
}
