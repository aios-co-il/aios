import type { Database } from "@/integrations/supabase/types";

export type ClientStatus = Database["public"]["Enums"]["client_status"];

export type FinanceExpenseItem = {
  id: string;
  category: string | null;
  amount: number;
};

export type SupplierExpenseRow = {
  id: string;
  supplier_name: string;
  agency_name: string;
  agency_id: string | null;
  amount: number;
};
