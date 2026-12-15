import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  saveSignatureEmailLook,
  saveTemplateEmailWording,
} from "./saveSignatureEmailDefaults";
import type {
  SendMode,
  SignatureEmailSettings,
  TemplateEmails,
} from "./sendDialogTypes";
import type { EmailDraftState } from "./useEmailDraft";

interface SaveEmailDefaultsButtonProps {
  tenantId?: string | null;
  mode: SendMode;
  documentId: string | undefined;
  emailSettings: SignatureEmailSettings | undefined;
  templateEmails: TemplateEmails | undefined;
  logoUrl: string | null;
  draft: EmailDraftState;
  disabled: boolean;
}

/** Saves the look for the tenant and, for a template, its wording too. */
export function SaveEmailDefaultsButton({
  tenantId,
  mode,
  documentId,
  emailSettings,
  templateEmails,
  logoUrl,
  draft,
  disabled,
}: SaveEmailDefaultsButtonProps) {
  const queryClient = useQueryClient();
  const [savingDefaults, setSavingDefaults] = useState(false);
  const forTemplate = mode === "template";

  async function save() {
    if (!tenantId) {
      return;
    }
    setSavingDefaults(true);
    try {
      await saveSignatureEmailLook({
        tenantId,
        emailSettings,
        logoUrl,
        emailColors: draft.emailColors,
      });
      if (forTemplate && documentId) {
        await saveTemplateEmailWording({
          tenantId,
          templateEmails,
          templateId: documentId,
          subject: draft.emailSubject,
          body: draft.emailBody,
        });
        await queryClient.invalidateQueries({
          queryKey: ["signature-template-email", tenantId],
        });
      }
      await queryClient.invalidateQueries({
        queryKey: ["signature-email-settings", tenantId],
      });
      toast.success(
        forTemplate
          ? "הלוגו והצבעים נשמרו לסוכנות, והנושא והגוף לתבנית"
          : "הלוגו והצבעים נשמרו לסוכנות",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "שמירת ההגדרות נכשלה");
    } finally {
      setSavingDefaults(false);
    }
  }

  const label = forTemplate
    ? "שמור עיצוב לסוכנות ונוסח לתבנית"
    : "שמור עיצוב לסוכנות";
  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      disabled={
        disabled || savingDefaults || !tenantId || (forTemplate && !documentId)
      }
      onClick={save}
    >
      {savingDefaults ? "שומר..." : label}
    </Button>
  );
}
