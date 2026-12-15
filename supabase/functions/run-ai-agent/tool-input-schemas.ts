import { z } from "npm:zod@3.25.76";
import type { Json } from "../_shared/database.types.ts";

export const toolInputObjectSchema = z.record(z.unknown()).catch({});

// Existing tool conventions: numeric text and quoted booleans are accepted.
const toolTextSchema = z.union([z.string(), z.number().transform(String)]);
export const optionalToolTextSchema = toolTextSchema
  .optional()
  .catch(undefined);
export const nullableToolTextSchema = toolTextSchema
  .nullable()
  .optional()
  .catch(undefined);

const numericTextSchema = z
  .string()
  .refine((value) => value.trim() !== "")
  .transform(Number)
  .pipe(z.number().finite());
export const toolNumberSchema = z.union([z.number(), numericTextSchema]);
export const optionalToolNumberSchema = toolNumberSchema
  .optional()
  .catch(undefined);
export const toolStringListSchema = z
  .array(z.unknown())
  .transform((items) =>
    items.filter((item): item is string => typeof item === "string"),
  )
  .optional()
  .catch(undefined);
export const toolBooleanSchema = z
  .union([
    z.boolean(),
    z.enum(["true", "false"]).transform((value) => value === "true"),
  ])
  .optional();

// Only free-form JSON contracts (workshop patches, broadcast filters and stored payloads)
// use this schema; named tool arguments define their fields beside their executor.
export const jsonPayloadSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonPayloadSchema),
    z.record(jsonPayloadSchema.optional()),
  ]),
);
