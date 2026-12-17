import { useMutation } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type GrokAuthMode = "bearer" | "hmac";

export type GrokSettingsInput = {
  grok_webhook_url: string;
  grok_webhook_auth: GrokAuthMode | "";
  grok_webhook_signature_header: string;
  /** New secret; empty means keep the Vault value. */
  grok_webhook_secret: string;
  clear_grok_webhook_secret?: boolean;
};

async function invokeGrokSettings(
  tenantId: string,
  body: Record<string, unknown>,
): Promise<void> {
  const { data, error } = await supabase.functions.invoke<{ ok?: boolean }>(
    "carmen-project-grok-settings",
    { body: { tenant_id: tenantId, ...body } },
  );
  if (error) {
    throw new Error(await errorText(error));
  }
  if (!data?.ok) {
    throw new Error("Save failed");
  }
}

async function errorText(error: Error): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    const payload = await error.context.json().catch(() => null);
    if (payload && typeof payload.error === "string") {
      return payload.error;
    }
  }
  return error.message;
}

export function useSaveRouteGrokSettings(tenantId: string) {
  return useMutation({
    mutationFn: (args: { routeId: string } & GrokSettingsInput) =>
      invokeGrokSettings(tenantId, {
        action: "save_route",
        route_id: args.routeId,
        grok_webhook_url: args.grok_webhook_url.trim() || null,
        grok_webhook_auth: args.grok_webhook_auth || null,
        grok_webhook_signature_header:
          args.grok_webhook_signature_header.trim() || null,
        grok_webhook_secret: args.grok_webhook_secret.trim() || undefined,
        clear_grok_webhook_secret: args.clear_grok_webhook_secret,
      }),
  });
}

export function useSaveOwnerGrokSettings(tenantId: string) {
  return useMutation({
    mutationFn: (
      args: GrokSettingsInput & { whatsapp_project_engine?: string | null },
    ) =>
      invokeGrokSettings(tenantId, {
        action: "save_owner",
        whatsapp_project_engine: args.whatsapp_project_engine ?? null,
        grok_webhook_url: args.grok_webhook_url.trim() || null,
        grok_webhook_auth: args.grok_webhook_auth || null,
        grok_webhook_signature_header:
          args.grok_webhook_signature_header.trim() || null,
        grok_webhook_secret: args.grok_webhook_secret.trim() || undefined,
        clear_grok_webhook_secret: args.clear_grok_webhook_secret,
      }),
  });
}
