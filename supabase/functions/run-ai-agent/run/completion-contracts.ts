import { z } from "npm:zod@3.25.76";

/** An OpenAI-compatible tool call as returned in `choices[0].message.tool_calls`. */
const chatToolCallSchema = z
  .object({
    id: z.string().optional(),
    extra_content: z.record(z.unknown()).optional(),
    function: z
      .object({ name: z.string(), arguments: z.unknown() })
      .passthrough(),
  })
  .passthrough();

/**
 * An assistant message from an OpenAI-compatible chat completion. It is sent
 * back to the provider as received, so fields not listed here are kept.
 */
const chatCompletionMessageSchema = z
  .object({
    role: z.string().optional().catch(undefined),
    content: z.unknown(),
    tool_calls: z.array(chatToolCallSchema).nullish(),
  })
  .passthrough();

export type ChatCompletionMessage = z.infer<typeof chatCompletionMessageSchema>;

const firstChoiceSchema = z.object({
  choices: z.array(z.object({ message: z.unknown() }).catch({})).nonempty(),
});

/** `choices[0].message` of a chat completion body, or undefined. */
export function firstChoiceMessage(data: unknown): unknown {
  const parsed = firstChoiceSchema.safeParse(data);
  return parsed.success ? parsed.data.choices[0].message : undefined;
}

const tokenCount = z.number().optional().catch(undefined);

const usageFieldsSchema = z
  .object({
    prompt_tokens: tokenCount,
    input_tokens: tokenCount,
    completion_tokens: tokenCount,
    output_tokens: tokenCount,
  })
  .catch({});

const chatUsageSchema = z.object({ usage: z.unknown() }).catch({});

/** Token usage of a chat completion (OpenAI or Anthropic field names). */
export function readChatUsage(
  data: unknown,
): { input: number; output: number } | null {
  const { usage } = chatUsageSchema.parse(data);
  if (!usage) {
    return null;
  }
  const fields = usageFieldsSchema.parse(usage);
  return {
    input: fields.prompt_tokens ?? fields.input_tokens ?? 0,
    output: fields.completion_tokens ?? fields.output_tokens ?? 0,
  };
}

/** Check the runtime assistant completion shape. */
export function isChatCompletionMessage(
  value: unknown,
): value is ChatCompletionMessage {
  return chatCompletionMessageSchema.safeParse(value).success;
}
