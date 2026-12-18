import { Share2 } from "lucide-react";
import { IntegrationVisibilitySelector } from "@/components/forms/IntegrationVisibilitySelector";
import { MetaWhatsAppTemplates } from "@/components/whatsapp/MetaWhatsAppTemplates";
import { MetaWhatsAppWarming } from "@/components/whatsapp/MetaWhatsAppWarming";
import { requireTenantId } from "@/lib/requireTenantId";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { Integration } from "./types";

type Props = {
  integration: Integration;
  settings: NonNullable<Integration["settings"]>;
  tenantId: string | null | undefined;
  userId: string | null | undefined;
  onShare: (integration: Integration) => void;
};

/** A line's templates, warming, sharing and visibility. */
export function LineTools({
  integration,
  settings,
  tenantId,
  userId,
  onShare,
}: Props) {
  const setSharingIntegration = onShare;
  // Lines are only listed once a tenant is selected.
  const lineTenantId = requireTenantId(tenantId);
  return (
    <>
      <Separator />
      <MetaWhatsAppTemplates
        tenantId={lineTenantId}
        integrationId={integration.id}
        displayPhone={settings.display_phone_number}
      />
      <Separator />
      <MetaWhatsAppWarming
        tenantId={lineTenantId}
        integrationId={integration.id}
        displayPhone={settings.display_phone_number}
        qualityRating={settings.quality_rating}
        initialAutoReplyEnabled={settings.warm_auto_reply_enabled === true}
        initialThanksText={settings.warm_auto_reply_text}
      />
      <Separator />
      {integration.user_id === userId && (
        <>
          <Button
            variant="outline"
            onClick={() => setSharingIntegration(integration)}
            className="w-full sm:w-auto"
          >
            <Share2 className="ml-2 h-4 w-4" />
            שתף חיבור עם ארגון
          </Button>
          <p className="text-xs text-muted-foreground">
            השיתוף נותן לארגון הנבחר להשתמש בחיבור הזה באוטומציות. האסימון נשאר
            בארגון הבעלים ואינו מועתק או מוצג.
          </p>
          <Separator />
        </>
      )}
      <IntegrationVisibilitySelector
        integrationId={integration.id}
        integrationName={integration.display_name || "Meta WhatsApp"}
        ownerId={integration.user_id}
        tenantId={lineTenantId}
      />
    </>
  );
}
