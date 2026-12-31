import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { edgeFunctionErrorMessage } from "@/lib/edgeFunctionInvoke";

const keyState = z.enum([
  "ok",
  "missing",
  "not_a_key",
  "refused",
  "no_credit",
  "no_answer",
]);

/** What supabase/functions/org-voice-agent answers (AgentReport in its handler.ts). */
const agentReport = z.object({
  openai: keyState,
  elevenlabs: keyState,
  plan: z
    .object({ tier: z.string(), used: z.number(), limit: z.number() })
    .nullable(),
  voices: z.array(z.string()),
  missingVoices: z.array(z.string()),
  ready: z.boolean(),
  problem: z.string().nullable(),
});

export type AgentReport = z.infer<typeof agentReport>;

const KEY_TEXT: Record<z.infer<typeof keyState>, string> = {
  ok: "המפתח עובד",
  missing: "לא נשמר מפתח",
  not_a_key: "מה ששמור הוא לא מפתח, וצריך להדביק אותו מחדש",
  refused: "המפתח נדחה או שחסרות לו הרשאות",
  no_credit: "המפתח תקין, אבל אין קרדיט בחשבון",
  no_answer: "הספק לא ענה, כדאי לנסות שוב",
};

/** Copies the live-call agent into the org's ElevenLabs account, or updates its copy. */
export async function prepareOrgVoiceAgent(
  tenantId: string,
): Promise<AgentReport> {
  const { data, error } = await supabase.functions.invoke("org-voice-agent", {
    body: { tenant_id: tenantId },
  });
  if (error) {
    throw new Error(await edgeFunctionErrorMessage(error, "הפעולה נכשלה"));
  }
  return agentReport.parse(data);
}

/** When the org's agent was last prepared, or null without one. */
export async function readOrgVoiceAgentDate(
  tenantId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("org_voice_agents")
    .select("updated_at")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.updated_at ?? null;
}

/** The report as lines for the screen. */
export function reportLines(report: AgentReport): Array<string> {
  const { plan } = report;
  return [
    `מפתח OpenAI: ${KEY_TEXT[report.openai]}.`,
    `מפתח ElevenLabs: ${KEY_TEXT[report.elevenlabs]}.`,
    ...(plan
      ? [
          `מסלול ElevenLabs: ${plan.tier}, נוצלו ${plan.used.toLocaleString("he-IL")} מתוך ${plan.limit.toLocaleString("he-IL")} קרדיטים.`,
        ]
      : []),
    ...(report.ready ? [`קולות בסוכן: ${report.voices.join(", ")}.`] : []),
    ...(report.missingVoices.length > 0
      ? [`קולות שלא נוספו: ${report.missingVoices.join(", ")}.`]
      : []),
    ...(report.problem ? [`הסוכן לא הוכן. הסיבה: ${report.problem}`] : []),
  ];
}
