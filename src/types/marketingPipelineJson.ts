import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";

const jsonValue: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValue),
    z.record(jsonValue.optional()),
  ]),
);

/** Stage targets are opaque JSON objects; every nested value is validated. */
export const jsonColumnObject = z.record(jsonValue.optional());
