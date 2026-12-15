import { skipToken, useQuery } from "@tanstack/react-query";
import { fetchTenantSetting } from "./fetchTenantSetting";
import type {
  SendMode,
  SignatureEmailSettings,
  TemplateEmails,
} from "./sendDialogTypes";

/** The tenant's saved email look, per-template wording and brand logo. */
export function useSignatureEmailSettings(
  open: boolean,
  tenantId: string | null | undefined,
  mode: SendMode,
) {
  const tenant = open && tenantId ? tenantId : null;

  const { data: emailSettings } = useQuery({
    queryKey: ["signature-email-settings", tenantId],
    queryFn: tenant
      ? async () =>
          (await fetchTenantSetting(
            tenant,
            "signature_email",
          )) as SignatureEmailSettings
      : skipToken,
  });

  const { data: templateEmails } = useQuery({
    queryKey: ["signature-template-email", tenantId],
    queryFn:
      tenant && mode === "template"
        ? async () =>
            ((await fetchTenantSetting(tenant, "signature_template_email")) ??
              {}) as TemplateEmails
        : skipToken,
  });

  const { data: brandLogo } = useQuery({
    queryKey: ["tenant-branding-logo", tenantId],
    queryFn: tenant
      ? async () => {
          const settings = (await fetchTenantSetting(tenant, "branding")) as {
            logoUrl?: string;
          } | null;
          return settings?.logoUrl || null;
        }
      : skipToken,
  });

  return { emailSettings, templateEmails, brandLogo };
}
