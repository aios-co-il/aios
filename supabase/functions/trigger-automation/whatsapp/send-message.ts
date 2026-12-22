import { fetchGreenApi } from "../../_shared/green-api/fetch.ts";
import { claimIdenticalWhatsAppSend } from "../../_shared/facebook-lead-dedup.ts";
import { resolveLineGatewayBase } from "../../_shared/wa-gateway/line-gateway-resolve.ts";
import { sendManusText } from "../../_shared/wa-gateway/send-text.ts";
import { replaceTemplateVariables } from "../template-variables.ts";

export async function sendWaMessage(opts: {
  providerType: "green_api" | "manus_wa";
  idInstance: string;
  apiTokenInstance: string;
  chatId: string;
  message: string;
  config: any;
  data: any;
  tenantSlug?: string;
  supabase?: any;
  tenantId?: string;
  /** The line's settings row, which may name the gateway it sends through. */
  gatewaySettings?: unknown;
  integrationId?: string | null;
}) {
  const {
    providerType,
    idInstance,
    apiTokenInstance,
    chatId,
    message,
    config,
    data,
    tenantSlug,
    supabase,
    tenantId,
  } = opts;
  if (providerType === "manus_wa") {
    const gateway = resolveLineGatewayBase(opts.gatewaySettings, {
      integrationId: opts.integrationId ?? undefined,
    });
    if (!gateway.ok) {
      throw new Error(`line_gateway_refused: ${JSON.stringify(gateway.body)}`);
    }
  }

  if (supabase && tenantId) {
    const bodyClaim = await claimIdenticalWhatsAppSend(supabase, {
      tenantId,
      chatId,
      message,
      leadgenId: data?.facebook_leadgen_id,
    });
    if (bodyClaim.duplicate) {
      return { skipped: "duplicate_identical_whatsapp" };
    }
  }
  const mediaType = config.media_type;
  const mediaUrl = config.media_url;

  if (providerType === "manus_wa") {
    const r = await sendManusText(
      {
        settings: opts.gatewaySettings,
        instanceId: idInstance,
        apiKey: apiTokenInstance,
        integrationId: opts.integrationId ?? undefined,
      },
      chatId,
      message,
    );
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j?.success === false) {
      throw new Error(`Manus error: ${JSON.stringify(j)}`);
    }
    return j;
  } else {
    const url = `https://api.green-api.com/waInstance${idInstance}/sendMessage/${apiTokenInstance}`;
    const r = await fetchGreenApi(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chatId,
        message,
        linkPreview: mediaType === "link",
      }),
    });
    const j = await r.json();
    if (!r.ok) {
      throw new Error(`Green API error: ${JSON.stringify(j)}`);
    }

    if (mediaUrl && mediaType === "file") {
      const resolvedMediaUrl = replaceTemplateVariables(
        mediaUrl,
        { ...data },
        tenantSlug,
      );
      const fileName =
        config.media_filename ||
        resolvedMediaUrl.split("/").pop()?.split("?")[0] ||
        "file";
      const fileUrl = `https://api.green-api.com/waInstance${idInstance}/sendFileByUrl/${apiTokenInstance}`;
      await fetchGreenApi(fileUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatId,
          urlFile: resolvedMediaUrl,
          fileName,
          caption: message,
        }),
      });
    }
    return j;
  }
}
