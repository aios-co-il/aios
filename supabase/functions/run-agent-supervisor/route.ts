import type { Tables } from "../_shared/database.types.ts";
import { resolveModelId } from "../_shared/models.ts";
import { parseRoutingDelegations } from "./delegations.ts";

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") || "";
const AI_GATEWAY_URL = "https://api.openai.com/v1/chat/completions";

/** Ask the model for child-agent delegations. */
export async function route(
  supervisor: Pick<Tables<"ai_agents">, "name" | "engine">,
  children: Array<{
    child_agent_id: string;
    routing_hint: string | null;
    child: Pick<Tables<"ai_agents">, "name" | "talent" | "system_prompt">;
  }>,
  goal: string,
  context: unknown,
) {
  // Ask LLM to pick which child agent(s) should handle the goal.
  const childDescriptions = children
    .map(
      (c, i) =>
        `${i + 1}. ${c.child.name} (id: ${c.child_agent_id}) — ${c.child.talent ?? c.child.system_prompt?.slice(0, 120) ?? ""}${c.routing_hint ? `\n   רמז ניתוב: ${c.routing_hint}` : ""}`,
    )
    .join("\n");

  const prompt = `אתה ה-Supervisor "${supervisor.name}". יש לך את הסוכנים-בנים הבאים:\n${childDescriptions}\n\nמטרה: ${goal}\n${context && Object.keys(Object(context)).length ? `קונטקסט: ${JSON.stringify(context)}\n` : ""}\nבחר את הסוכן המתאים ביותר (או יותר מאחד אם חיוני) והחזר JSON בפורמט: {"delegations":[{"agent_id":"<uuid>","sub_goal":"<טקסט>"}]}. אל תוסיף הסבר.`;

  const resp = await fetch(AI_GATEWAY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: resolveModelId(supervisor.engine ?? "gemini-2.5-flash"),
      messages: [
        {
          role: "system",
          content:
            "אתה Supervisor שמנתב משימות לסוכנים מומחים. החזר JSON בלבד.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!resp.ok) {
    throw new Error(`routing LLM ${resp.status}: ${await resp.text()}`);
  }
  const data = await resp.json();
  const content = data.choices?.[0]?.message?.content ?? "{}";
  return parseRoutingDelegations(content);
}
