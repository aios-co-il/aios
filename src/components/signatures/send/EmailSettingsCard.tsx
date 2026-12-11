import { EmailColorsField } from "./EmailColorsField";
import { EmailLogoPicker } from "./EmailLogoPicker";
import { EmailWordingFields } from "./EmailWordingFields";
import { SaveEmailDefaultsButton } from "./SaveEmailDefaultsButton";
import type { SendSignatureDialogModel } from "./useSendSignatureDialog";

interface EmailSettingsCardProps {
  model: SendSignatureDialogModel;
  tenantId?: string | null;
  documentId: string | undefined;
}

/** The email's logo, wording and colors, and saving them as defaults. */
export function EmailSettingsCard({
  model,
  tenantId,
  documentId,
}: EmailSettingsCardProps) {
  const { settings, logo, draft, signer } = model;
  const disabled = !!signer.busy;
  return (
    <div className="space-y-2 rounded-lg border p-3 min-w-0">
      <EmailLogoPicker
        logoUrl={logo.logoUrl}
        brandLogo={settings.brandLogo}
        tenantId={tenantId}
        disabled={disabled}
        onChoose={logo.chooseLogo}
      />
      <EmailWordingFields
        draft={draft}
        picked={signer.picked}
        disabled={disabled}
      />
      <EmailColorsField draft={draft} disabled={disabled} />
      <SaveEmailDefaultsButton
        tenantId={tenantId}
        mode={model.mode}
        documentId={documentId}
        emailSettings={settings.emailSettings}
        templateEmails={settings.templateEmails}
        logoUrl={logo.logoUrl}
        draft={draft}
        disabled={disabled}
      />
    </div>
  );
}
