import { Checkbox } from "@/components/ui/checkbox";
import type { EmailOption } from "./emailRecipients";

interface RecipientOptionRowsProps {
  validOptions: Array<EmailOption>;
  invalidOptions: Array<EmailOption>;
  selectedEmailSet: Set<string>;
  onToggle: (email: string) => void;
}

/** The pickable team emails, then the members without one. */
export function RecipientOptionRows({
  validOptions,
  invalidOptions,
  selectedEmailSet,
  onToggle,
}: RecipientOptionRowsProps) {
  return (
    <div className="p-2 space-y-1">
      {validOptions.length === 0 && invalidOptions.length === 0 && (
        <div className="text-xs text-muted-foreground px-2 py-3 text-center">
          אין נמענים מהצוות
        </div>
      )}
      {validOptions.map((opt) => {
        const checked = selectedEmailSet.has(opt.email);
        return (
          <div
            key={opt.email}
            role="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggle(opt.email);
            }}
            className="flex items-start gap-2 px-2 py-1.5 rounded hover:bg-accent cursor-pointer text-xs"
          >
            <Checkbox
              checked={checked}
              onCheckedChange={() => onToggle(opt.email)}
              onClick={(e) => e.stopPropagation()}
              className="mt-0.5 pointer-events-none"
            />
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">
                {opt.icon} {opt.label}
              </div>
              <div className="text-muted-foreground truncate text-[10px]">
                {opt.email}
              </div>
            </div>
          </div>
        );
      })}
      {invalidOptions.length > 0 && (
        <div className="px-2 pt-2 pb-1 text-[10px] text-muted-foreground border-t mt-1">
          ללא כתובת אימייל (לא ניתן לבחור):
        </div>
      )}
      {invalidOptions.map((opt, index) => (
        <div
          key={`${opt.label}-${index}`}
          className="flex items-start gap-2 px-2 py-1.5 rounded text-xs opacity-60"
          title="חסרה כתובת אימייל לאיש צוות זה"
        >
          <Checkbox checked={false} disabled className="mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="font-medium truncate">
              {opt.icon} {opt.label}
            </div>
            <div className="text-muted-foreground truncate text-[10px]">
              אין אימייל מוגדר
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
