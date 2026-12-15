import { Search, X } from "lucide-react";

import { Input } from "@/components/ui/input";

import { personInitials } from "./taskDetailModel";

interface AssignmentSearchProps {
  open: boolean;
  setOpen: (v: boolean) => void;
  search: string;
  setSearch: (v: string) => void;
  placeholder: string;
  options: Array<{ id: string; name: string }>;
  onPick: (id: string) => void;
}

/** A search field whose first ten matches open below it. */
export function AssignmentSearch({
  open,
  setOpen,
  search,
  setSearch,
  placeholder,
  options,
  onPick,
}: AssignmentSearchProps) {
  return (
    <div className="relative flex-1 min-w-0">
      <Search className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
      <Input
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        className="h-7 pr-7 bg-card text-xs"
      />
      {open && options.length > 0 && (
        <div className="absolute z-50 top-full mt-1 w-full bg-popover border rounded-md shadow-elevation-2 max-h-40 overflow-y-auto">
          {options.slice(0, 10).map((option) => (
            <button
              key={option.id}
              type="button"
              className="w-full px-3 py-2 text-right text-sm hover:bg-accent transition-colors"
              onMouseDown={() => {
                onPick(option.id);
                setSearch("");
                setOpen(false);
              }}
            >
              {option.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface AssignmentChipProps {
  name: string;
  withInitials?: boolean;
  onOpen: () => void;
  onClear: () => void;
}

/** The chosen person or entity; a click reopens the search, X clears it. */
export function AssignmentChip({
  name,
  withInitials = true,
  onOpen,
  onClear,
}: AssignmentChipProps) {
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-1.5 py-0.5 text-xs max-w-full"
      onClick={onOpen}
    >
      {withInitials && (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-[9px] font-bold">
          {personInitials(name)}
        </span>
      )}
      <span className="truncate">{name}</span>
      <X
        className="h-3 w-3 text-muted-foreground shrink-0"
        onClick={(e) => {
          e.stopPropagation();
          onClear();
        }}
      />
    </button>
  );
}
