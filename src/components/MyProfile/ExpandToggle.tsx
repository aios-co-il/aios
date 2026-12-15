import { ChevronDown, ChevronUp } from "lucide-react";

type Props = { title: string; isOpen: boolean; onToggle: () => void };

/** A full-width section heading that opens and closes its list. */
export function ExpandToggle({ title, isOpen, onToggle }: Props) {
  return (
    <div className="flex items-center justify-between">
      <button
        className="w-full flex items-center justify-between p-2 hover:bg-muted/50 rounded text-foreground"
        onClick={onToggle}
      >
        <h3 className="font-semibold text-lg">{title}</h3>
        {isOpen ? (
          <ChevronUp className="h-5 w-5" />
        ) : (
          <ChevronDown className="h-5 w-5" />
        )}
      </button>
    </div>
  );
}
