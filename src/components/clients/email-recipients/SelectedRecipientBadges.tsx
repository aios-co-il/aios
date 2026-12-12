import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { normalizeEmail, type EmailOption } from "./emailRecipients";

interface SelectedRecipientBadgesProps {
  selectedEmails: Array<string>;
  validOptions: Array<EmailOption>;
  onRemove: (email: string) => void;
}

/** One removable badge per chosen email, named by its option when it has one. */
export function SelectedRecipientBadges({
  selectedEmails,
  validOptions,
  onRemove,
}: SelectedRecipientBadgesProps) {
  if (selectedEmails.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {selectedEmails.map((email) => {
        const opt = validOptions.find((o) => o.email === normalizeEmail(email));
        return (
          <Badge
            key={email}
            variant="secondary"
            className="text-[10px] gap-1 pr-1.5 pl-1 h-6"
          >
            <span className="truncate max-w-[180px]">
              {opt ? `${opt.icon || ""} ${opt.label}` : email}
            </span>
            <button
              type="button"
              onClick={() => onRemove(email)}
              className="hover:bg-destructive/20 rounded p-0.5"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </Badge>
        );
      })}
    </div>
  );
}
