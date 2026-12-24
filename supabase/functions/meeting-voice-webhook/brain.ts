// The org's Carmen answers a question asked in the meeting.
const LOG = "[meeting-voice-webhook]";

/** The org's brain answers the question as a short spoken line. */
export async function askBrain(
  tenantId: string,
  userId: string,
  question: string,
  who: string,
): Promise<string | null> {
  const res = await fetch(
    `${Deno.env.get("SUPABASE_URL")}/functions/v1/run-ai-agent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      },
      body: JSON.stringify({
        tenant_id: tenantId,
        user_id: userId,
        surface: "internal_chat",
        command_text:
          `[שיחה חיה בזום] ${who || "משתתף"} אומר/ת בפגישה: "${question}"\n` +
          `ענה בעברית, בקול, במשפט או שניים קצרים, בלי רשימות ובלי סימונים. אל תבצע פעולות שכותבות או שולחות, רק ענה.`,
      }),
    },
  );
  if (!res.ok) {
    console.error(LOG, "brain", res.status);
    return null;
  }
  const data = await res.json().catch(() => ({}));
  const out = String(data?.output ?? "").trim();
  return out ? out.slice(0, 600) : null;
}
