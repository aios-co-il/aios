import { cn } from "@/lib/utils";

/** A zone that takes Ctrl+V while hovered: an invisible field catches the paste. */
export function PasteZone(props: {
  hasFiles: boolean;
  pasteRef: React.RefObject<HTMLTextAreaElement>;
  onPasteFiles: (clipboardData: DataTransfer) => void;
  onPick: () => void;
}) {
  const { hasFiles, pasteRef } = props;
  function focusPasteField() {
    const field = pasteRef.current;
    if (!field || document.activeElement === field) {
      return;
    }
    field.focus({ preventScroll: true });
  }
  return (
    <div
      data-file-paste="true"
      onMouseEnter={focusPasteField}
      className={cn(
        "flex flex-col rounded-lg border border-dashed border-muted-foreground/30 hover:bg-muted/20 transition-colors focus-within:border-primary focus-within:bg-primary/5 focus-within:ring-2 focus-within:ring-ring",
        hasFiles ? "mt-3 min-h-[88px]" : "flex-1 min-h-[140px]",
      )}
    >
      <div className="relative min-h-[64px] flex-1">
        <textarea
          ref={pasteRef}
          data-file-paste="true"
          aria-label="הדבקת תמונה"
          className="absolute inset-0 h-full w-full resize-none bg-transparent p-0 text-transparent caret-transparent outline-none"
          onPaste={(e) => {
            e.preventDefault();
            e.currentTarget.value = "";
            props.onPasteFiles(e.clipboardData);
          }}
          onInput={(e) => {
            e.currentTarget.value = "";
          }}
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-3 py-4 text-center text-xs text-muted-foreground">
          {hasFiles
            ? "שימו את העכבר כאן והדביקו Ctrl+V"
            : "שימו את העכבר כאן והדביקו Ctrl+V, או גררו קובץ"}
        </div>
      </div>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={props.onPick}
        className="relative z-10 pb-3 text-xs text-muted-foreground hover:text-foreground"
      >
        או לחץ לבחירה
      </button>
    </div>
  );
}
