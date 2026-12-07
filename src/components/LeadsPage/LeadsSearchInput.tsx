import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Typing pause before the search reaches the lead queries. */
export const LEADS_SEARCH_DEBOUNCE_MS = 300;

/**
 * Searches leads by name, phone or company, with a clear button. The box
 * shows each keystroke at once; onChange fires once typing pauses, so the
 * lead queries run per search and not per letter.
 */
export function LeadsSearchInput({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const [text, setText] = useState(value);
  const lastSent = useRef(value);

  // Each edit restarts the pause, so retyping the last sent text after a
  // clear is still sent.
  useEffect(() => {
    if (text === lastSent.current) {
      return;
    }
    const timer = setTimeout(() => {
      lastSent.current = text;
      onChange(text);
    }, LEADS_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, onChange]);

  // A value set from outside (preset, clear filters) replaces the typed text.
  useEffect(() => {
    if (value !== lastSent.current) {
      lastSent.current = value;
      setText(value);
    }
  }, [value]);

  /** Empties the box and the search at once, without waiting for the pause. */
  function clear() {
    lastSent.current = "";
    setText("");
    onChange("");
  }

  return (
    <div className={cn("relative min-w-0", className)}>
      <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="text"
        placeholder="חיפוש לפי שם, טלפון או חברה..."
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="h-9 rounded-xl border-transparent bg-muted pr-9 text-sm shadow-none focus-visible:border-brand-accent-400 focus-visible:bg-card"
      />
      {text && (
        <Button
          variant="ghost"
          size="icon"
          onClick={clear}
          className="absolute left-1 top-1/2 h-7 w-7 -translate-y-1/2 rounded-full"
          title="נקה חיפוש"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
