import type { FastTarget } from "../fast-lane/answer.ts";
import type { ConversationTurn } from "../run/conversation-history.ts";
import type { ToolCall } from "../stream-completion.ts";
import { withoutSentLines } from "../../_shared/project-routes/hand-off-line.ts";
import { NOT_FOR_PHONE } from "./instructions.ts";
import type { PhoneTool } from "./request.ts";

/** Enough for "כן" and "תזכירי לי על זה"; the rest of the chat stays out of this call. */
const HISTORY_TURNS = 4;
const TIMEOUT_MS = 20_000;

/** One tool for the phone to run, its arguments as the model wrote them. */
export type PhoneCall = { name: string; arguments: string };

/** What the model chose: tools for the phone, an answer, or neither. */
export type PhoneChoice =
  | { kind: "calls"; calls: Array<PhoneCall> }
  | { kind: "answer"; text: string }
  | { kind: "not_for_phone"; reason: string };

export type PhoneQuestion = {
  instructions: string;
  history: Array<ConversationTurn>;
  message: string;
  tools: Array<PhoneTool>;
  fetchImpl?: typeof fetch;
};

type Completion = {
  choices?: Array<{
    finish_reason?: string | null;
    message?: {
      content?: string | null;
      tool_calls?: Array<Pick<ToolCall, "function">>;
    };
  }>;
};

/** Endings that leave half an answer, or a tool with half its arguments. */
const CUT_OFF = new Set(["length", "content_filter"]);

/** Asks the models in order; one that refuses the call or breaks off gives way to the next. */
export async function choosePhoneStep(
  targets: ReadonlyArray<FastTarget>,
  question: PhoneQuestion,
): Promise<PhoneChoice> {
  let reason = "no_model";
  for (const target of targets) {
    try {
      const response = await (question.fetchImpl ?? fetch)(target.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${target.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody(target.model, question)),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) {
        const completion = (await response.json()) as Completion;
        const choice = completion.choices?.[0];
        if (choice?.message && !CUT_OFF.has(String(choice.finish_reason))) {
          return choiceOf(choice.message, question.tools);
        }
        reason = `cut_off_${choice?.finish_reason ?? "empty"}`;
      } else {
        await response.body?.cancel();
        reason = `http_${response.status}`;
      }
    } catch (error) {
      reason = error instanceof Error ? error.name : "error";
    }
    console.warn(`[phone] ${target.model} failed: ${reason}`);
  }
  return { kind: "not_for_phone", reason };
}

/** Reads the model's message; a tool the phone did not offer is not passed on. */
function choiceOf(
  message: NonNullable<NonNullable<Completion["choices"]>[number]["message"]>,
  tools: ReadonlyArray<PhoneTool>,
): PhoneChoice {
  const asked = (message.tool_calls ?? []).map((call) => call.function);
  const calls = asked.filter((call) =>
    tools.some((tool) => tool.name === call.name),
  );
  if (calls.length > 0) {
    return { kind: "calls", calls };
  }
  const text = (message.content ?? "").trim();
  return text && asked.length === 0
    ? { kind: "answer", text }
    : { kind: "not_for_phone", reason: "handed_over" };
}

function requestBody(model: string, question: PhoneQuestion) {
  const notForPhone = {
    name: NOT_FOR_PHONE,
    description: "ההודעה, או מה שנשאר ממנה, לא לכלים של הטלפון.",
    parameters: { type: "object", properties: {} },
  };
  return {
    model,
    messages: [
      { role: "system", content: question.instructions },
      ...withoutSentLines(question.history).slice(-HISTORY_TURNS),
      { role: "user", content: question.message },
    ],
    tools: [...question.tools, notForPhone].map((tool) => ({
      type: "function",
      function: tool,
    })),
  };
}
