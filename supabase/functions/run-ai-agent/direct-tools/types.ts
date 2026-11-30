import type { z } from "npm:zod@3.25.76";
import type { directToolSchema } from "../request/body.ts";

/** Direct callers may omit fields; the HTTP boundary supplies defaults before dispatch. */
export type DirectToolRequest = Partial<z.infer<typeof directToolSchema>>;
