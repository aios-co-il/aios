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
import type { NamedOption } from "./quickTaskTypes";

interface OptionCommandProps {
  placeholder: string;
  noneLabel: string;
  search: string;
  onSearch: (value: string) => void;
  selectedId: string | null;
  items: Array<NamedOption>;
  onSelect: (id: string | null) => void;
}

function CheckMark({ shown }: { shown: boolean }) {
  return (
    <Check
      className={cn("h-3 w-3 mr-1", shown ? "opacity-100" : "opacity-0")}
    />
  );
}

/** A searchable single choice with a "none" option first. */
export function OptionCommand({
  placeholder,
  noneLabel,
  search,
  onSearch,
  selectedId,
  items,
  onSelect,
}: OptionCommandProps) {
  return (
    <Command>
      <CommandInput
        placeholder={placeholder}
        className="h-8 text-xs"
        value={search}
        onValueChange={onSearch}
      />
      <CommandList>
        <CommandEmpty>לא נמצא</CommandEmpty>
        <CommandGroup>
          <CommandItem onSelect={() => onSelect(null)}>
            <CheckMark shown={!selectedId} />
            {noneLabel}
          </CommandItem>
          {items.map((item) => (
            <CommandItem key={item.id} onSelect={() => onSelect(item.id)}>
              <CheckMark shown={selectedId === item.id} />
              {item.name}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

interface TeamCommandProps {
  search: string;
  onSearch: (value: string) => void;
  items: Array<NamedOption>;
  selectedIds: Array<string>;
  onToggle: (id: string) => void;
}

/** A searchable multi-choice of extra people on the task. */
export function TeamCommand({
  search,
  onSearch,
  items,
  selectedIds,
  onToggle,
}: TeamCommandProps) {
  return (
    <Command>
      <CommandInput
        placeholder="חיפוש איש צוות..."
        className="h-8 text-xs"
        value={search}
        onValueChange={onSearch}
      />
      <CommandList>
        <CommandEmpty>לא נמצא</CommandEmpty>
        <CommandGroup>
          {items.map((item) => (
            <CommandItem key={item.id} onSelect={() => onToggle(item.id)}>
              <CheckMark shown={selectedIds.includes(item.id)} />
              {item.name}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
