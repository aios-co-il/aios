// Carmen on Meta WhatsApp. The Cloud API has no group messaging, so this line
// is 1:1 by construction. The connection's Carmen role (primary, secondary,
// none) is respected like on the Green and Manus webhooks, failing closed to
// secondary.
import { handleCarmenMessage } from "../../_shared/carmen.ts";
import {
  type CarmenConnectionRole,
  resolveCarmenConnectionRole,
} from "../../_shared/carmen-connection-role.ts";
import { messageText } from "../../_shared/meta-whatsapp.ts";
import { metaLineToken, metaPicture } from "../inbound-picture.ts";
import type {
  ContactNames,
  StoredMessage,
  WebhookMessage,
} from "../messages/webhook-message.ts";
import type { LineChange } from "../request/line-change.ts";
import { resolvePinnedCarmenTarget } from "./pinned-target.ts";
import { copyToTargetTenant } from "./shared-copy.ts";

/** Hands a live inbound message to the line's Carmen; never throws. */
export async function runCarmenTurn(
  change: LineChange,
  item: WebhookMessage,
  stored: StoredMessage,
  contactNames: ContactNames,
): Promise<void> {
  const { admin, integration, settings } = change;
  try {
    const target = await resolvePinnedCarmenTarget(
      admin,
      integration.id,
      integration.tenant_id,
    );
    if (!target) {
      return;
    }
    if (
      target.tenantId !== integration.tenant_id &&
      !(await copyToTargetTenant(change, item, stored, target, contactNames))
    ) {
      return;
    }

    await handleCarmenMessage({
      supabase: admin,
      connectionRole: await lineCarmenRole(change, target.tenantId),
      tenantId: target.tenantId,
      integrationId: integration.id,
      connectionUserId: target.userId,
      chatId: item.peerPhone,
      phoneNumber: item.peerPhone,
      senderName: contactNames.get(item.peerPhone) || "",
      messageText: messageText(item.message),
      isIncoming: true,
      isManualOutgoing: false,
      isGroup: false,
      sourceChannel: "own_instance",
      // Read only if the turn reaches Carmen's brain, with this number's own
      // token (AIO-683).
      picture: metaPicture(item.message, {
        token: () => metaLineToken(admin, integration.id),
        graphVersion:
          settings.graph_version ?? Deno.env.get("META_GRAPH_API_VERSION"),
      }),
    });
  } catch (carmenError) {
    console.error(
      "Carmen handling failed for Meta WhatsApp message",
      carmenError,
    );
  }
}

/** The line's role for the target tenant; secondary when the lookup fails. */
async function lineCarmenRole(
  { admin, integration, settings }: LineChange,
  tenantId: string,
): Promise<CarmenConnectionRole> {
  try {
    const { data: manusOwner, error: manusErr } = await admin
      .from("tenant_integrations")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("integration_type", "manus_wa")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    if (manusErr) {
      throw manusErr;
    }
    return resolveCarmenConnectionRole(integration, {
      tenantHasActiveManus: Boolean(manusOwner?.id),
    });
  } catch (roleErr) {
    console.error(
      "[meta-wa] manus_wa ownership check failed — Carmen in secondary mode:",
      roleErr,
    );
    return settings?.carmen_role === "none" ? "none" : "secondary";
  }
}
