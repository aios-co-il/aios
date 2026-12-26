import { z } from "npm:zod@3.25.76";

const toolCallSchema = z.object({
  id: z.string().nullish(),
  type: z.string().nullish(),
  function: z
    .object({
      name: z.string().nullish(),
      arguments: z.string().nullish(),
    })
    .nullish(),
});

const choiceSchema = z
  .object({
    message: z
      .object({
        content: z.string().nullish(),
        tool_calls: z.array(toolCallSchema).nullish(),
      })
      .nullish(),
  })
  .nullish();

const completionSchema = z.object({
  choices: z.array(z.unknown()).nullish(),
  usage: z
    .object({
      prompt_tokens: z.number().nullish(),
      completion_tokens: z.number().nullish(),
    })
    .nullish(),
});

/** Validate consumed fields while keeping the original provider extension objects. */
export function readChatCompletion(value: unknown) {
  if (!isCompletion(value)) {
    return malformedCompletion();
  }

  const choice = value.choices?.[0];

  if (!isChoice(choice)) {
    return malformedCompletion();
  }

  return { message: choice?.message, usage: value.usage ?? {} };
}

/** The checks have no transforms, so successful validation also narrows the original. */
function isCompletion(
  value: unknown,
): value is z.infer<typeof completionSchema> {
  return completionSchema.safeParse(value).success;
}

/** Retain unconsumed tool metadata, including vendor extensions. */
function isChoice(value: unknown): value is z.infer<typeof choiceSchema> {
  return choiceSchema.safeParse(value).success;
}

/** Report malformed provider fields without exposing their contents. */
function malformedCompletion(): never {
  console.warn("[run-ai-agent-v2] rejected malformed model response");
  throw new Error("Malformed model response");
}
