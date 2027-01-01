import { z } from "npm:zod@3.25.76";

const optionalText = z.string().trim().max(300).nullish();

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("request"),
    tenant_id: z.string().uuid(),
    name: z.string().trim().min(1).max(300),
    phone: optionalText,
    email: optionalText,
  }),
  z.object({
    action: z.literal("decide"),
    request_id: z.string().uuid(),
    approve: z.boolean(),
  }),
]);

export type ClientAccessBody = z.infer<typeof bodySchema>;
export type DecideBody = Extract<ClientAccessBody, { action: "decide" }>;

/** The body, or null (logged) when it is not one of the two actions. */
export function parseBody(value: unknown): ClientAccessBody | null {
  const parsed = bodySchema.safeParse(value);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join("."));
    console.warn("[client-access-request] invalid body", fields);
    return null;
  }
  return parsed.data;
}
