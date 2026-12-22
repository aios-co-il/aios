import { z } from "zod";

const stepSchema = z.object({
  action_type: z.string().optional(),
  success: z.unknown().transform(Boolean),
  error: z.string().optional(),
});
const flowSchema = z.object({
  flow: z.unknown(),
  agent_output: z.string().optional(),
  output: z.string().optional(),
  success: z.boolean().optional(),
  error: z.string().optional(),
  skipped: z.union([z.string(), z.boolean()]).optional(),
  held: z.boolean().optional(),
  queued: z.boolean().optional(),
  steps: z.array(z.unknown()).optional(),
});
const envelopeSchema = z.object({ results: z.array(z.unknown()) });
const wrappedSchema = z.object({ response: z.unknown() });

/** The agent bubble reflects the run's result, including holds and failures. */
export function triggerReplyContent(data: unknown): string {
  const envelope = envelopeSchema.safeParse(data);
  if (!envelope.success) {
    return standaloneReply(data);
  }

  const first = envelope.data.results.find((item) => item !== null);
  if (first === undefined && envelope.data.results.length > 0) {
    return "⏭ האוטומציה דולגה";
  }
  const outer = flowSchema.safeParse(first);
  const wrapper = wrappedSchema.safeParse(first);
  const parsed = flowSchema.safeParse(
    wrapper.success && wrapper.data.response !== undefined
      ? wrapper.data.response
      : first,
  );
  if (!parsed.success) {
    throw new Error("תגובה לא תקינה מהאוטומציה");
  }

  const flow = parsed.data;
  if (
    flow.error ||
    flow.success === false ||
    (outer.success && outer.data.success === false)
  ) {
    throw new Error(
      flow.error ||
        (outer.success ? outer.data.error : undefined) ||
        "האוטומציה נכשלה",
    );
  }
  if (flow.held && flow.queued === false) {
    throw new Error("לא ניתן לשמור את ההתראה להמשך");
  }
  if (flow.held || flow.skipped) {
    return flow.held
      ? "⏸ האוטומציה ממתינה לסיום שעות השקט"
      : "⏭ האוטומציה דולגה";
  }

  const steps = (flow.steps ?? []).flatMap((value) => {
    if (value === null) {
      return [];
    }
    const result = stepSchema.safeParse(value);
    if (!result.success) {
      throw new Error("תוצאת שלב לא תקינה");
    }
    return [result.data];
  });
  const lines = steps
    .filter((step) => !flow.agent_output || step.action_type !== "agent")
    .map((step) =>
      step.success
        ? `✅ ${step.action_type}`
        : `❌ ${step.action_type}: ${step.error}`,
    )
    .join("\n");
  if (flow.flow && flow.agent_output) {
    return lines ? `${flow.agent_output}\n\n---\n${lines}` : flow.agent_output;
  }
  if (flow.flow) {
    return lines || "הפלוו הופעל בהצלחה";
  }
  return flow.output || "האוטומציה הופעלה בהצלחה.";
}

/** Notification holds can return directly instead of a results envelope. */
function standaloneReply(data: unknown): string {
  const parsed = flowSchema.safeParse(data);
  if (
    parsed.success &&
    (parsed.data.error ||
      parsed.data.success === false ||
      (parsed.data.held && parsed.data.queued === false))
  ) {
    throw new Error(parsed.data.error || "לא ניתן לשמור את ההתראה להמשך");
  }
  if (parsed.success && (parsed.data.held || parsed.data.skipped)) {
    return parsed.data.held
      ? "⏸ האוטומציה ממתינה לסיום שעות השקט"
      : "⏭ האוטומציה דולגה";
  }
  throw new Error(
    parsed.success
      ? parsed.data.error || "תגובה לא תקינה מהאוטומציה"
      : "תגובה לא תקינה מהאוטומציה",
  );
}
