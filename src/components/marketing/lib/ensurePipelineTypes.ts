import type { Tables } from "@/integrations/supabase/types";

export type StageTemplate = Tables<"marketing_stage_templates">;

export type MarketingTrack = "campaigns" | "seo_geo" | "social_organic";

export interface DefaultStage {
  stage_type:
    | "strategy"
    | "copy"
    | "creative"
    | "target_paid"
    | "target_seo"
    | "target_organic"
    | "measurement";
  name: string;
  position_x: number;
  position_y: number;
  sort_order: number;
}
