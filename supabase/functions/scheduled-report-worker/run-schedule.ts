// One claimed schedule: its share link goes out on each channel, the
// delivery is recorded, and the cadence advances even when it fails.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { finishSchedule } from "./due.ts";
import { sendScheduledEmail } from "./email-channel.ts";
import { ensureReportShare } from "./share.ts";
import {
  sendScheduledWhatsApp,
  type WhatsAppChannelDeps,
  type WhatsAppSenderDetail,
} from "./whatsapp-channel.ts";

type ChannelResults = Record<
  string,
  { ok: boolean; error?: string; picture?: boolean }
>;

/** The text of a thrown value. */
function errorText(value: unknown): string {
  return value instanceof Error ? value.message : String(value);
}

/** The WhatsApp channel's outcome, a thrown error included. */
function whatsappOutcome(
  deps: WhatsAppChannelDeps,
  schedule: any,
  message: string,
  shareUrl: string,
) {
  return sendScheduledWhatsApp(deps, schedule, message, shareUrl).catch(
    (channelError) => ({
      ok: false,
      error: errorText(channelError),
      sender: undefined as WhatsAppSenderDetail | undefined,
      picture: false,
    }),
  );
}

/** sent when every channel worked, partial when some did, else failed. */
function deliveryStatus(channelResults: ChannelResults): string {
  const values = Object.values(channelResults);
  const succeeded = values.filter((result) => result.ok).length;
  return succeeded === values.length
    ? "sent"
    : succeeded > 0
      ? "partial"
      : "failed";
}

/** Sends the schedule's report on its channels and records the delivery. */
async function deliver(
  admin: DbClient,
  deps: WhatsAppChannelDeps,
  schedule: any,
  targetId: string,
): Promise<Record<string, unknown>> {
  const channelResults: ChannelResults = {};
  const shareUrl = await ensureReportShare(admin, schedule, targetId);
  const clientName = schedule.clients?.name || "לקוח";
  const message = `${schedule.message?.trim() || `הדוח החדש של ${clientName} מוכן לצפייה`}\n\n📊 ${shareUrl}`;
  const channels: Array<string> = schedule.channels || [];
  let whatsappSender: WhatsAppSenderDetail | undefined;
  if (channels.includes("whatsapp")) {
    const whatsapp = await whatsappOutcome(deps, schedule, message, shareUrl);
    channelResults.whatsapp = {
      ok: whatsapp.ok,
      error: whatsapp.error,
      ...(whatsapp.picture ? { picture: true } : {}),
    };
    whatsappSender = whatsapp.sender;
  }
  if (channels.includes("email")) {
    channelResults.email = await sendScheduledEmail(
      schedule,
      clientName,
      shareUrl,
    );
  }
  const status = deliveryStatus(channelResults);
  await admin.from("report_deliveries").insert({
    schedule_id: schedule.id,
    tenant_id: schedule.tenant_id,
    client_id: schedule.client_id,
    target_type: schedule.target_type,
    target_id: targetId,
    channels,
    status,
    details: {
      share_url: shareUrl,
      channels: channelResults,
      ...(whatsappSender ? { whatsapp_sender: whatsappSender } : {}),
    },
  });
  await finishSchedule(admin, schedule.id);
  return { schedule_id: schedule.id, status, channels: channelResults };
}

/** Runs one claimed schedule; a failure is recorded and the cadence still advances. */
export async function runSchedule(
  admin: DbClient,
  deps: WhatsAppChannelDeps,
  schedule: any,
  targetId: string,
): Promise<Record<string, unknown>> {
  try {
    return await deliver(admin, deps, schedule, targetId);
  } catch (scheduleError) {
    const message = errorText(scheduleError);
    await admin.from("report_deliveries").insert({
      schedule_id: schedule.id,
      tenant_id: schedule.tenant_id,
      client_id: schedule.client_id,
      target_type: schedule.target_type,
      target_id: targetId,
      channels: schedule.channels || [],
      status: "failed",
      details: { error: message },
    });
    // Advance the cadence even on failure to avoid a tight retry loop.
    await finishSchedule(admin, schedule.id);
    return { schedule_id: schedule.id, status: "failed", error: message };
  }
}
