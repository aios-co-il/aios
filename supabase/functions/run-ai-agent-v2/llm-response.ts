// Zod reader for the OpenAI chat-completions response the ReAct loop consumes.
import { z } from "npm:zod@3.25.76";

const toolCallSchema = z.object({
  id: z
    .string()
    .nullish()
    .transform((value) => value ?? undefined),
  type: z
    .literal("function")
    .nullish()
    .transform((value) => value ?? undefined),
  extra_content: z
    .record(z.unknown())
    .nullish()
    .transform((value) => value ?? undefined)
    .catch(() => modelDefault("tool-call metadata", undefined)),
  function: z.object({
    name: z.string().min(1),
    arguments: z
      .string()
      .nullish()
      .transform((value) => value ?? "{}"),
  }),
});

const EMPTY_MESSAGE = { content: null, tool_calls: [] };

const EMPTY_USAGE = { prompt_tokens: 0, completion_tokens: 0 };

const messageSchema = z
  .object({
    content: z
      .string()
      .nullish()
      .transform((value) => value ?? null)
      .catch(() => modelDefault("message content", null)),
    tool_calls: z
      .array(z.unknown())
      .nullish()
      .transform((calls) => (calls ?? []).map(readToolCall)),
  })
  .catch(() => modelDefault("message", EMPTY_MESSAGE));

const usageSchema = z
  .object({
    prompt_tokens: z
      .number()
      .nullish()
      .transform((count) => count ?? 0)
      .catch(() => modelDefault("token count", 0)),
    completion_tokens: z
      .number()
      .nullish()
      .transform((count) => count ?? 0)
      .catch(() => modelDefault("token count", 0)),
  })
  .nullish()
  .transform((usage) => usage ?? EMPTY_USAGE)
  .catch(() => modelDefault("usage", EMPTY_USAGE));

const chatCompletionSchema = z
  .object({
    choices: z
      .array(z.unknown())
      .nullish()
      .transform((choices) => choices ?? [])
      .catch(() => modelDefault("message array", []))
      .transform((choices) => {
        const parsed = z.object({ message: z.unknown() }).safeParse(choices[0]);

        return parsed.success
          ? readMessage(parsed.data.message)
          : choices.length
            ? modelDefault("first choice", EMPTY_MESSAGE)
            : EMPTY_MESSAGE;
      }),
    usage: usageSchema,
  })
  .catch(() =>
    modelDefault("response", { choices: EMPTY_MESSAGE, usage: EMPTY_USAGE }),
  );

/** Recover non-action fields only when the response still carries usable work or text. */
export function readChatCompletion(raw: unknown) {
  const { choices: message, usage } = chatCompletionSchema.parse(raw);

  if (!message.content?.trim() && message.tool_calls.length === 0) {
    return rejectModelResponse("unusable model response");
  }

  return { message, usage };
}

/** A rejected provider payload whose active run must be closed as failed. */
export class InvalidModelResponseError extends Error {
  constructor() {
    super("Malformed model response");
    this.name = "InvalidModelResponseError";
  }
}

/** Record malformed provider fields without logging their potentially private contents. */
function modelDefault<Value>(field: string, value: Value): Value {
  console.warn(`[run-ai-agent-v2] defaulted malformed model ${field}`);
  return value;
}

/** Retain unconsumed provider metadata when recovering the consumed message fields. */
function readMessage(value: unknown) {
  const message = messageSchema.parse(value);

  return value && typeof value === "object" && !Array.isArray(value)
    ? { ...value, ...message }
    : message;
}

/** Preserve tool and function extensions while applying field-level recovery. */
function readToolCall(value: unknown) {
  const parsed = toolCallSchema.safeParse(value);

  if (!parsed.success) {
    return rejectModelResponse("malformed model tool call");
  }

  const call = parsed.data;

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return call;
  }

  const originalFunction = "function" in value ? value.function : null;
  const originalMetadata =
    "extra_content" in value ? value.extra_content : null;

  return {
    ...value,
    ...call,
    extra_content:
      call.extra_content &&
      originalMetadata &&
      typeof originalMetadata === "object" &&
      !Array.isArray(originalMetadata)
        ? { ...originalMetadata, ...call.extra_content }
        : call.extra_content,
    function:
      originalFunction &&
      typeof originalFunction === "object" &&
      !Array.isArray(originalFunction)
        ? { ...originalFunction, ...call.function }
        : call.function,
  };
}

/** Fail before dispatch or completion without including provider payloads in errors. */
function rejectModelResponse(reason: string): never {
  console.warn(`[run-ai-agent-v2] rejected ${reason}`);
  throw new InvalidModelResponseError();
}
