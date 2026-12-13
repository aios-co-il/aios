import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function TasksChatSearchInput({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
      <Input
        placeholder="חיפוש משימה או לקוח..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-full pr-7 text-xs bg-card"
      />
    </div>
  );
}
