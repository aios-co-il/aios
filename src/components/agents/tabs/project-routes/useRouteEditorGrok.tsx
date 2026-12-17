import { useEffect, useState } from "react";
import { type GrokWebhookForm } from "./GrokWebhookFields";
import {
  useSaveRouteGrokSettings,
  type GrokSettingsInput,
} from "./useProjectGrokSettings";
import type { ProjectRouteRow } from "./useProjectRoutes";

const EMPTY: GrokWebhookForm = {
  grok_webhook_url: "",
  grok_webhook_auth: "",
  grok_webhook_signature_header: "",
  grok_webhook_secret: "",
};

/** Grok webhook fields for one route in the editor. */
export function useRouteEditorGrok(
  tenantId: string,
  route: ProjectRouteRow | null,
) {
  const saveGrok = useSaveRouteGrokSettings(tenantId);
  const [grok, setGrok] = useState<GrokWebhookForm>(EMPTY);

  useEffect(() => {
    if (!route) {
      return;
    }
    setGrok({
      grok_webhook_url: route.grok_webhook_url ?? "",
      grok_webhook_auth:
        (route.grok_webhook_auth as GrokWebhookForm["grok_webhook_auth"]) ?? "",
      grok_webhook_signature_header: route.grok_webhook_signature_header ?? "",
      grok_webhook_secret: "",
    });
  }, [route]);

  async function saveIfDirty(): Promise<void> {
    if (!route?.id || !grokFieldsDirty(grok, route)) {
      return;
    }
    const input: GrokSettingsInput & { routeId: string } = {
      routeId: route.id,
      ...grok,
    };
    await saveGrok.mutateAsync(input);
  }

  return { grok, setGrok, saveIfDirty };
}

function grokFieldsDirty(
  grok: GrokWebhookForm,
  route: ProjectRouteRow,
): boolean {
  return (
    grok.grok_webhook_secret.trim().length > 0 ||
    grok.grok_webhook_url.trim() !== (route.grok_webhook_url ?? "").trim() ||
    grok.grok_webhook_auth !== (route.grok_webhook_auth ?? "") ||
    grok.grok_webhook_signature_header.trim() !==
      (route.grok_webhook_signature_header ?? "").trim()
  );
}
