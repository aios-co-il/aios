import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

interface SearchHeaderProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

/** Search box pinned to the top of an open select list. */
export function SearchHeader({
  value,
  onChange,
  placeholder,
}: SearchHeaderProps) {
  return (
    <div
      className="sticky top-0 z-10 bg-popover p-2 border-b"
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="relative">
        <Search className="absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <Input
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="h-8 text-xs pr-7"
        />
      </div>
    </div>
  );
}

/** Shown in place of the options when the search matches nothing. */
export function NoMatches({ text }: { text: string }) {
  return (
    <div className="px-2 py-4 text-center text-xs text-muted-foreground">
      {text}
    </div>
  );
}
