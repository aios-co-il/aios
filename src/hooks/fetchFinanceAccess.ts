import { supabase } from "@/integrations/supabase/client";

/** Finance RLS helpers: read vs write financial data. */
export async function fetchFinanceAccess(
  userId: string,
): Promise<{ read: boolean; write: boolean }> {
  const [read, write] = await Promise.all([
    supabase.rpc("has_finance_permission", { _user_id: userId }),
    supabase.rpc("has_finance_write_permission", { _user_id: userId }),
  ]);
  if (read.error) {
    throw read.error;
  }
  if (write.error) {
    throw write.error;
  }
  return { read: read.data === true, write: write.data === true };
}
