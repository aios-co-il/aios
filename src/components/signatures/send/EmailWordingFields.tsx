import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SignatureContactDetails } from "@/components/signatures/signatureContactUtils";
import type { EmailDraftState } from "./useEmailDraft";

const BODY_TOKENS: Array<[label: string, token: string]> = [
  ["שם פרטי", "{{first_name}}"],
  ["שם משפחה", "{{last_name}}"],
  ["שם מלא", "{{name}}"],
  ["חברה", "{{company}}"],
  ["טלפון", "{{phone}}"],
  ["אימייל", "{{email}}"],
  ["כתובת", "{{address}}"],
  ["ח.פ / ת.ז", "{{id_number}}"],
  ["שם המסמך", "{{title}}"],
  ["שולח", "{{sender}}"],
];

function pickedSummary(picked: SignatureContactDetails) {
  return (
    [
      picked.firstName && `שם פרטי: ${picked.firstName}`,
      picked.lastName && `שם משפחה: ${picked.lastName}`,
      picked.phone && `טלפון: ${picked.phone}`,
    ]
      .filter(Boolean)
      .join(" · ") || picked.name
  );
}

interface EmailWordingFieldsProps {
  draft: EmailDraftState;
  picked: SignatureContactDetails | null;
  disabled: boolean;
}

/** The email subject and body, with buttons that insert contact tokens. */
export function EmailWordingFields({
  draft,
  picked,
  disabled,
}: EmailWordingFieldsProps) {
  return (
    <>
      <div className="space-y-2">
        <Label>נושא האימייל</Label>
        <Input
          value={draft.emailSubject}
          onChange={(event) => draft.setEmailSubject(event.target.value)}
          disabled={disabled}
        />
      </div>
      <div className="space-y-2">
        <Label>גוף האימייל</Label>
        <div className="flex flex-wrap gap-1">
          {BODY_TOKENS.map(([label, token]) => (
            <Button
              key={token}
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs"
              disabled={disabled}
              onClick={() =>
                draft.setEmailBody(
                  (current) =>
                    `${current}${current && !current.endsWith(" ") ? " " : ""}${token}`,
                )
              }
            >
              {label}
            </Button>
          ))}
        </div>
        {picked && (
          <p className="text-xs text-muted-foreground">
            {pickedSummary(picked)}
          </p>
        )}
        <Textarea
          value={draft.emailBody}
          onChange={(event) => draft.setEmailBody(event.target.value)}
          disabled={disabled}
          rows={4}
          placeholder="היי {{first_name}}, מצורף מסמך לחתימה"
        />
      </div>
    </>
  );
}
