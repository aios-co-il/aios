import { format, startOfMonth, subMonths } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { seoMonthlyDb } from "./seoMonthlyDb";
import type {
  MonthlyClientRow,
  MonthlyShareRow,
  MonthlyWorkRow,
  PriorMonthWork,
} from "./monthlyWorkTypes";

/** The client's name, website and home tenant. */
export async function fetchMonthlyClient(
  clientId: string,
): Promise<MonthlyClientRow | null> {
  const { data, error } = await supabase
    .from("clients")
    .select("id, name, website, tenant_id")
    .eq("id", clientId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data as MonthlyClientRow | null;
}

/**
 * The month's work log. The natural key is (client_id, month); no tenant
 * filter, since shared-agency rows often live on the client's home tenant.
 */
export async function fetchMonthlyWork(
  clientId: string,
  month: string,
): Promise<MonthlyWorkRow | null> {
  const { data, error } = await seoMonthlyDb
    .from("seo_monthly_updates")
    .select("id, month, status, notes, work, tenant_id")
    .eq("client_id", clientId)
    .eq("month", month)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data as MonthlyWorkRow | null;
}

/** Every month (YYYY-MM-DD) this client has a work log for, oldest first. */
export async function fetchWorkMonths(
  clientId: string,
): Promise<Array<string>> {
  const { data, error } = await seoMonthlyDb
    .from("seo_monthly_updates")
    .select("month")
    .eq("client_id", clientId)
    .order("month", { ascending: true });
  if (error) {
    throw error;
  }
  return (data as Array<{ month: string }>).map((r) => r.month.slice(0, 10));
}

/** Work logs from two months before the given month up to it, newest first. */
export async function fetchPriorMonthsWork(
  clientId: string,
  month: string,
): Promise<Array<PriorMonthWork>> {
  const from = format(
    startOfMonth(subMonths(new Date(`${month}T12:00:00`), 2)),
    "yyyy-MM-dd",
  );
  const { data, error } = await seoMonthlyDb
    .from("seo_monthly_updates")
    .select("month, work")
    .eq("client_id", clientId)
    .gte("month", from)
    .lte("month", month)
    .order("month", { ascending: false });
  if (error) {
    throw error;
  }
  return data as Array<PriorMonthWork>;
}

/** The month's public share, or null when there is none (or no table yet). */
export async function fetchMonthlyShare(
  clientId: string,
  month: string,
): Promise<MonthlyShareRow | null> {
  const { data, error } = await seoMonthlyDb
    .from("seo_monthly_shares")
    .select("share_token, is_active, updated_at")
    .eq("client_id", clientId)
    .eq("month", month)
    .maybeSingle();
  if (error) {
    // Table may not exist yet on prod before migration
    if (String(error.message || "").includes("seo_monthly_shares")) {
      return null;
    }
    throw error;
  }
  return data as MonthlyShareRow | null;
}
