import type { Tables } from "@/integrations/supabase/types";

/** A client that can get a tracking code. */
export type Client = Pick<Tables<"clients">, "id" | "name" | "website">;

/** A site tracking config with its client's name. */
export type TrackingConfig = Pick<
  Tables<"site_tracking_configs">,
  "id" | "client_id" | "tracking_id" | "website_domain" | "is_active"
> & {
  settings: Record<string, boolean>;
  clients?: { id: string; name: string } | null;
};
