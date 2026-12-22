import { z } from "npm:zod@3.25.76";

export const amount = z
  .union([z.string(), z.number().finite()])
  .nullish()
  .transform((value) => parseFloat(String(value)));
