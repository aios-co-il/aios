import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/** The service-role client the function reads and updates recordings with. */
export function serviceClient() {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  return createClient(supabaseUrl, supabaseServiceKey);
}
