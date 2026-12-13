/** The served handler: day-after reminders for meetings set yesterday, then same-day reminders, across tenants. */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  dayAfterMessage,
  REMINDER_LEAD_COLUMNS,
  type ReminderResult,
  sameDayMessage,
} from "./reminder-lead.ts";
import { remindersCallerAllowed } from "./caller.ts";
import { runReminderPass } from "./reminder-pass.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** Yesterday's local start and end, the window a day-after reminder's meeting was set in. */
function yesterdayWindow(now: Date): { start: Date; end: Date } {
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const start = new Date(yesterday);
  start.setHours(0, 0, 0, 0);
  const end = new Date(yesterday);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

async function checkReminders(): Promise<Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(supabaseUrl, serviceKey);

  const now = new Date();
  const today = now.toISOString().split("T")[0];
  const yesterday = yesterdayWindow(now);
  const results = {
    dayAfterReminders: [] as Array<ReminderResult>,
    sameDayReminders: [] as Array<ReminderResult>,
    errors: [] as Array<string>,
  };
  const base = { supabase, supabaseUrl, serviceKey, errors: results.errors };

  // tenant-scope: a cron pass over every tenant; each lead carries its own tenant_id.
  const dayAfter = await supabase
    .from("leads")
    .select(REMINDER_LEAD_COLUMNS)
    .gte("meeting_set_date", yesterday.start.toISOString())
    .lte("meeting_set_date", yesterday.end.toISOString())
    .is("meeting_reminder_day_after_sent_at", null)
    .neq("meeting_date", today);
  await runReminderPass(
    dayAfter,
    "Day-after",
    {
      ...base,
      triggerType: "meeting_day_after",
      sentColumn: "meeting_reminder_day_after_sent_at",
      messageFor: dayAfterMessage,
    },
    results.dayAfterReminders,
  );

  // tenant-scope: a cron pass over every tenant; each lead carries its own tenant_id.
  const sameDay = await supabase
    .from("leads")
    .select(REMINDER_LEAD_COLUMNS)
    .eq("meeting_date", today)
    .is("meeting_reminder_same_day_sent_at", null);
  await runReminderPass(
    sameDay,
    "Same-day",
    {
      ...base,
      triggerType: "meeting_same_day",
      sentColumn: "meeting_reminder_same_day_sent_at",
      messageFor: sameDayMessage,
    },
    results.sameDayReminders,
  );

  return new Response(
    JSON.stringify({
      success: true,
      message: "Meeting reminders check completed",
      results,
      timestamp: new Date().toISOString(),
    }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
}

export async function handleReminders(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (!remindersCallerAllowed(req)) {
    console.warn(
      "[check-meeting-reminders] refused: caller is not the service role",
    );
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  try {
    return await checkReminders();
  } catch (error: unknown) {
    console.error("Error in check-meeting-reminders:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
}
