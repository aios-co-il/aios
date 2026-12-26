import { z } from "npm:zod@3.25.76";

export const amount = z
  .union([z.string(), z.number().finite()])
  .nullish()
  .transform((value, ctx) => {
    const parsed = parseFloat(String(value));

    if (
      typeof value === "string" &&
      value.trim() !== "" &&
      !Number.isFinite(parsed)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Expected numeric amount text",
      });
      return z.NEVER;
    }

    return parsed;
  });
