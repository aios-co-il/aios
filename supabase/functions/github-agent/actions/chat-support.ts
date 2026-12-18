import { requiresApproval } from "./approval-decision.ts";
import { AI_GATEWAY_URL, type AgentRequest, corsHeaders } from "../config.ts";
import { getUserContext } from "../user-context.ts";

// ==========================================
// Chat Support - understands user requests
// ==========================================
/** Analyze a support request and queue actions only after normalizing approval. */
export async function handleChatSupport(
  supabase: any,
  request: AgentRequest,
  userId: string | null,
  tenantId: string,
  apiKey: string,
  githubToken: string | null,
) {
  const { message, user_id: reportingUserId } = request;
  if (!message) {
    throw new Error("Missing message");
  }

  // Get user context
  const targetUserId = reportingUserId || userId;
  const userContext = await getUserContext(supabase, targetUserId, tenantId);

  const systemPrompt = `אתה סוכן תמיכה טכנית חכם של מערכת AIOS - מערכת CRM לניהול לקוחות, לידים וסוכנויות.

## היכולות שלך:
1. **ניתוח בעיות** - כשמשתמש אומר "לא עובד", "אין לי גישה", "יש שגיאה" - אתה מבין את ההקשר
2. **בדיקת הרשאות** - אתה יכול לבדוק אם למשתמש יש הרשאות למודול מסוים
3. **תיקון קוד** - אם זה באג בקוד, אתה יכול להציע תיקון ולפתוח PR (דורש אישור)
4. **הבנת הקשר** - אם למשתמש אין גישה בכוונה (לפי ההרשאות) - זו לא תקלה

## פרטי המשתמש הנוכחי:
${JSON.stringify(userContext, null, 2)}

## כללים חשובים:
- אם זה נראה כמו באג בקוד → הצע תיקון, סמן כ-action_needed: "code_fix"
- אם למשתמש אין הרשאה בכוונה → הסבר שזה לפי ההגדרות, לא תקלה
- אם צריך שינוי הרשאות → סמן כ-action_needed: "permission_change" (דורש אישור אדמין)
- אם לא ברור → שאל שאלות הבהרה
- תמיד ענה בעברית

## פורמט תשובה (JSON):
{
  "response": "הטקסט שיוצג למשתמש",
  "action_needed": null | "code_fix" | "permission_change" | "config_change" | "escalate",
  "action_details": { ... } | null,
  "requires_approval": true/false,
  "severity": "low" | "medium" | "high"
}`;

  const aiResponse = await fetch(AI_GATEWAY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message },
      ],
    }),
  });

  if (!aiResponse.ok) {
    throw new Error(`AI error: ${aiResponse.status}`);
  }

  const aiData = await aiResponse.json();
  const content = aiData.choices?.[0]?.message?.content || "";

  // Try to parse JSON response
  let parsed;
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    parsed = jsonMatch
      ? JSON.parse(jsonMatch[0])
      : { response: content, action_needed: null };
  } catch {
    parsed = { response: content, action_needed: null };
  }

  if (
    parsed.action_needed != null &&
    typeof parsed.action_needed !== "string"
  ) {
    console.error(
      "[github-agent] rejected non-string action_needed",
      parsed.action_needed,
    );
    parsed.action_needed = null;
  }

  const requiresApprovalRaw = parsed.requires_approval;
  parsed.requires_approval = requiresApproval(requiresApprovalRaw);

  let queueError: string | null = null;

  // If action needed and requires approval, add to queue
  if (parsed.action_needed && parsed.requires_approval) {
    const { error } = await supabase.from("agent_approval_queue").insert({
      tenant_id: tenantId,
      requested_by: userId,
      action_type: parsed.action_needed,
      title: `${parsed.action_needed}: ${message.substring(0, 100)}`,
      description: parsed.response,
      context: { message, user_context: userContext, ai_analysis: parsed },
      proposed_changes: parsed.action_details,
      status: "pending",
    });

    if (error) {
      console.error("[github-agent] agent_approval_queue insert failed", error);
      queueError = error.message || "Failed to queue approval";
      parsed.response += `\n\n⚠️ לא הצלחתי להעביר את הפעולה לתור אישורים: ${queueError}`;
    } else {
      parsed.response +=
        "\n\n⏳ הפעולה הועברה לתור אישורים. אדמין צריך לאשר לפני ביצוע.";
    }
  }

  const queued = Boolean(
    parsed.action_needed && parsed.requires_approval && !queueError,
  );

  // Log the action
  await supabase.from("agent_action_log").insert({
    tenant_id: tenantId,
    action_type: "chat_support",
    action_details: {
      message,
      response: parsed,
      requires_approval_raw: requiresApprovalRaw,
      queue_error: queueError,
    },
    status: queueError ? "error" : queued ? "pending_approval" : "success",
    user_id: userId,
    conversation_id: request.conversation_id,
  });

  return new Response(JSON.stringify(parsed), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
