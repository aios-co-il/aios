import { SpellCheck, X } from "lucide-react";
import { useTypingSuggestion } from "./useTypingSuggestion";

interface TypingSuggestionProps {
  /** What the text box holds. */
  text: string;
  /** The organization the text is written in; none means no suggestions. */
  tenantId: string | null | undefined;
  /** Puts the fixed text in the box; nothing is replaced or sent without this tap. */
  onAccept: (text: string) => void;
}

/** One line at the text box: the typed text with its mistakes fixed, to tap or to dismiss. */
export function TypingSuggestion({
  text,
  tenantId,
  onAccept,
}: TypingSuggestionProps) {
  const { suggestion, settle } = useTypingSuggestion(text, tenantId);
  if (!suggestion) {
    return null;
  }

  return (
    <div dir="rtl" className="flex shrink-0 items-center gap-1 px-2 py-1">
      <button
        type="button"
        // Keeps the cursor, and a phone's keyboard, in the text box.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          settle(suggestion);
          onAccept(suggestion);
        }}
        title="החלפה לטקסט המתוקן"
        className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1 text-start text-sm opacity-80 hover:opacity-100"
      >
        <SpellCheck className="h-4 w-4 shrink-0" />
        <span className="shrink-0">תיקון:</span>
        <span dir="auto" className="line-clamp-3 break-words font-medium">
          {suggestion}
        </span>
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => settle(text)}
        aria-label="התעלמות מהתיקון"
        className="shrink-0 rounded-md p-1 opacity-60 hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
