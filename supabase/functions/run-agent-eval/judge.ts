import { resolveModelId } from "../_shared/models.ts";
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") || "";
const AI_GATEWAY_URL = "https://api.openai.com/v1/chat/completions";

/** Score one completion against its textual expected answer. */
export async function judge(
  input: string,
  expected: string,
  actual: string,
): Promise<{ score: number; reasoning: string }> {
  const resp = await fetch(AI_GATEWAY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: resolveModelId("gemini-2.5-pro"),
      messages: [
        {
          role: "system",
          content:
            'אתה שופט מומחה. השווה תשובה של AI מול תשובה צפויה והחזר JSON: {"score": 0-100, "reasoning":"..."}. ענה ב-JSON בלבד.',
        },
        {
          role: "user",
          content: `קלט: ${input}\n\nצפוי: ${expected}\n\nבפועל: ${actual}`,
        },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!resp.ok) {
    return { score: 0, reasoning: `judge failed: ${resp.status}` };
  }
  const data = await resp.json();
  try {
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
    return {
      score: Number(parsed.score) || 0,
      reasoning: String(parsed.reasoning ?? ""),
    };
  } catch {
    return { score: 0, reasoning: "judge json parse failed" };
  }
}
