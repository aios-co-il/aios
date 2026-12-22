import { z } from "zod";
import { Constants, type Enums } from "@/integrations/supabase/types";

/** Recognize approval modes declared by the generated database enum. */
export function isApprovalMode(value: unknown): value is MarketingApprovalMode {
  return approvalModeSchema.safeParse(value).success;
}

export type MarketingApprovalMode = Enums<"marketing_approval_mode">;

const approvalModeSchema = z.enum(
  Constants.public.Enums.marketing_approval_mode,
);
