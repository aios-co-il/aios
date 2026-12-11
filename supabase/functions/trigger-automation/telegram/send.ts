import { fillTelegramTemplate, telegramChatIdOf } from "./message.ts";

/** The org needs an active bot of its own or one shared into it. */
async function requireActiveBot(supabase: any, tenantId: string) {
  const { data: tgBotState } = await supabase
    .from("telegram_bot_state")
    .select("id, shared_from_state_id")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .maybeSingle();
  if (!tgBotState) {
    throw new Error(
      "לארגון זה אין בוט טלגרם פעיל. יש לחבר בוט בהגדרות הטלגרם או לבקש שיתוף מארגון אחר.",
    );
  }
}

async function postTelegramMessage(
  chatId: string,
  stepConfig: any,
): Promise<any> {
  const TG_BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!TG_BOT_TOKEN) {
    throw new Error("TELEGRAM_BOT_TOKEN not configured");
  }
  const telegramResponse = await fetch(
    `https://api.telegram.org/bot${TG_BOT_TOKEN}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: stepConfig.message_template || "No message configured",
        parse_mode: stepConfig.telegram_parse_mode || "HTML",
      }),
    },
  );
  const telegramData = await telegramResponse.json();
  if (!telegramResponse.ok) {
    throw new Error(
      `Telegram API failed [${telegramResponse.status}]: ${JSON.stringify(telegramData)}`,
    );
  }
  return telegramData;
}

/** The flow's Telegram step: fill the template, send it, and log it. */
export async function sendTelegramStep(
  supabase: any,
  tenantId: string,
  stepConfig: any,
  stepData: any,
  previousStepOutput: any,
) {
  fillTelegramTemplate(stepConfig, stepData, previousStepOutput);
  const telegramChatId = telegramChatIdOf(stepConfig, stepData);
  if (!Deno.env.get("TELEGRAM_BOT_TOKEN")) {
    throw new Error(
      "Telegram integration not configured (missing TELEGRAM_BOT_TOKEN)",
    );
  }
  if (!telegramChatId) {
    throw new Error("Telegram chat_id is required");
  }
  await requireActiveBot(supabase, tenantId);
  const telegramData = await postTelegramMessage(telegramChatId, stepConfig);
  await supabase.from("telegram_messages").insert({
    tenant_id: tenantId,
    chat_id: parseInt(telegramChatId),
    text: stepConfig.message_template,
    direction: "outbound",
    raw_update: telegramData.result,
  });
  return { success: true, message_id: telegramData.result?.message_id };
}
