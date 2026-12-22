import type { Database } from "@/integrations/supabase/types";

import { Constants } from "@/integrations/supabase/types";

/** Whether a stored status is one the client status editor represents. */
export function isClientStatus(value: string): value is ClientStatus {
  return (
    Constants.public.Enums.client_status as ReadonlyArray<string>
  ).includes(value);
}

export type ClientStatus = Database["public"]["Enums"]["client_status"];
