// Zod reader for the OpenAI chat-completions response the ReAct loop consumes.
import { z } from "npm:zod@3.25.76";

const toolCallSchema = z
  .object({
    id: z
      .string()
      .optional()
      .catch(() => modelDefault("tool-call field", undefined)),
    type: z
      .literal("function")
      .optional()
      .catch(() => modelDefault("tool-call field", undefined)),
    extra_content: z
      .record(z.unknown())
      .optional()
      .catch(() => modelDefault("tool-call field", undefined)),
    function: z
      .object({
        name: z
          .string()
          .optional()
          .catch(() => modelDefault("tool-call field", undefined)),
        arguments: z
          .string()
          .min(1)
          .catch(() => modelDefault("tool arguments", "{}")),
      })
      .catch(() => modelDefault("tool function", { arguments: "{}" })),
  })
  .catch(() => modelDefault("tool call", { function: { arguments: "{}" } }));

const EMPTY_MESSAGE = { content: null, tool_calls: [] };
const EMPTY_USAGE = { prompt_tokens: 0, completion_tokens: 0 };

const messageSchema = z
  .object({
    content: z
      .string()
      .nullable()
      .catch(() => modelDefault("message content", null)),
    tool_calls: z
      .array(toolCallSchema)
      .catch(() => modelDefault("message array", [])),
  })
  .catch(() => modelDefault("message", EMPTY_MESSAGE));

const usageSchema = z
  .object({
    prompt_tokens: z.number().catch(() => modelDefault("token count", 0)),
    completion_tokens: z.number().catch(() => modelDefault("token count", 0)),
  })
  .catch(() => modelDefault("usage", EMPTY_USAGE));

const chatCompletionSchema = z
  .object({
    choices: z
      .array(z.unknown())
      .catch(() => modelDefault("message array", []))
      .transform((choices) => {
        const parsed = z
          .object({ message: messageSchema })
          .safeParse(choices[0]);
        return parsed.success ? parsed.data.message : EMPTY_MESSAGE;
      }),
    usage: usageSchema,
  })
  .catch(() =>
    modelDefault("response", { choices: EMPTY_MESSAGE, usage: EMPTY_USAGE }),
  );

/** First choice's message and token usage; anything malformed reads as empty. */
export function readChatCompletion(raw: unknown) {
  const { choices: message, usage } = chatCompletionSchema.parse(raw);
  return { message, usage };
}

/** Record malformed provider fields without logging their potentially private contents. */
function modelDefault<Value>(field: string, value: Value): Value {
  console.warn(`[run-ai-agent-v2] defaulted malformed model ${field}`);
  return value;
}
