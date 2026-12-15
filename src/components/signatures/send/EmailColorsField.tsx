import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SignatureEmailColorFields } from "@/components/signatures/SignatureEmailPreview";
import { DEFAULT_SIGNATURE_EMAIL_COLORS } from "../../../../supabase/functions/_shared/signature-email-template.ts";
import type { EmailDraftState } from "./useEmailDraft";

interface EmailColorsFieldProps {
  draft: EmailDraftState;
  disabled: boolean;
}

/** The email colors, with a reset to the defaults. */
export function EmailColorsField({ draft, disabled }: EmailColorsFieldProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label>צבעי המייל</Label>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-xs"
          disabled={disabled}
          onClick={() => draft.setEmailColors(DEFAULT_SIGNATURE_EMAIL_COLORS)}
        >
          איפוס
        </Button>
      </div>
      <SignatureEmailColorFields
        colors={draft.emailColors}
        disabled={disabled}
        onChange={draft.setEmailColors}
      />
    </div>
  );
}
