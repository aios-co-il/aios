import { useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ChevronDown, Mail } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  EMAIL_REGEX,
  normalizeEmail,
  splitEmailOptions,
  toggledEmails,
  withEmail,
  withoutEmail,
  type EmailOption,
  type EmailsUpdater,
} from "./emailRecipients";
import { ManualEmailInput } from "./ManualEmailInput";
import { RecipientOptionRows } from "./RecipientOptionRows";
import { SelectedRecipientBadges } from "./SelectedRecipientBadges";

interface EmailRecipientsSelectorProps {
  options: Array<EmailOption>;
  selectedEmails: Array<string>;
  onChange: (emails: EmailsUpdater) => void;
}

/** Picks report recipients from the team's emails or typed ones. */
export function EmailRecipientsSelector({
  options,
  selectedEmails,
  onChange,
}: EmailRecipientsSelectorProps) {
  const [open, setOpen] = useState(false);
  const [manualEmail, setManualEmail] = useState("");
  const selectedEmailSet = new Set(selectedEmails.map(normalizeEmail));
  const { validOptions, invalidOptions } = splitEmailOptions(options);

  // Always use functional updates to avoid stale-state bugs when the user
  // clicks multiple recipients in quick succession.
  function toggleEmail(email: string) {
    onChange((prev) => toggledEmails(prev, email));
  }

  function removeEmail(email: string) {
    onChange((prev) => withoutEmail(prev, email));
  }

  function addManualEmail() {
    const trimmed = normalizeEmail(manualEmail);
    if (!trimmed) {
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      return;
    }
    onChange((prev) => withEmail(prev, trimmed));
    setManualEmail("");
  }

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-full justify-between text-xs font-normal"
          >
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Mail className="h-3 w-3" />
              {selectedEmails.length > 0
                ? `${selectedEmails.length} נמענים נבחרו`
                : "בחר נמענים..."}
            </span>
            <ChevronDown className="h-3 w-3 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[320px] p-0" align="start" dir="rtl">
          <ScrollArea className="max-h-[280px]">
            <RecipientOptionRows
              validOptions={validOptions}
              invalidOptions={invalidOptions}
              selectedEmailSet={selectedEmailSet}
              onToggle={toggleEmail}
            />
          </ScrollArea>
          <ManualEmailInput
            value={manualEmail}
            onValueChange={setManualEmail}
            onAdd={addManualEmail}
          />
        </PopoverContent>
      </Popover>

      <SelectedRecipientBadges
        selectedEmails={selectedEmails}
        validOptions={validOptions}
        onRemove={removeEmail}
      />
    </div>
  );
}
