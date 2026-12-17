import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  deleteShopifyStore,
  saveShopifyStore,
  type StoreForm,
} from "./shopifyStoreMutations";
import type { ClientOpt, ShopifyStoreRow } from "./types";

export function useShopifyStoresAdmin(tenantId: string | null) {
  const queryClient = useQueryClient();

  const storesQuery = useQuery({
    queryKey: ["shopify-stores-admin", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shopify_stores" as any)
        .select(
          "id, tenant_id, shop_domain, store_name, admin_access_token, is_active, sync_enabled, last_sync_at, client_id",
        )
        .eq("tenant_id", tenantId!)
        .order("created_at", { ascending: false });
      if (error) {
        throw error;
      }
      return (data || []) as unknown as Array<ShopifyStoreRow>;
    },
    enabled: !!tenantId,
  });

  const clientsQuery = useQuery({
    queryKey: ["shopify-settings-clients", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, name")
        .eq("tenant_id", tenantId!)
        .order("name");
      if (error) {
        throw error;
      }
      return (data || []) as Array<ClientOpt>;
    },
    enabled: !!tenantId,
  });

  const saveMutation = useMutation({
    mutationFn: async (form: StoreForm) => {
      if (!tenantId) {
        throw new Error("חסר דייר");
      }
      await saveShopifyStore(tenantId, form);
    },
    onSuccess: (_data, form) => {
      toast.success(form.editing ? "החנות עודכנה" : "החנות נוספה");
      queryClient.invalidateQueries({
        queryKey: ["shopify-stores-admin", tenantId],
      });
    },
    onError: (e: Error) =>
      toast.error("שגיאה בשמירה", { description: e.message }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!tenantId) {
        throw new Error("חסר דייר");
      }
      await deleteShopifyStore(tenantId, id);
    },
    onSuccess: () => {
      toast.success("החנות הוסרה");
      queryClient.invalidateQueries({
        queryKey: ["shopify-stores-admin", tenantId],
      });
    },
    onError: (e: Error) =>
      toast.error("שגיאה במחיקה", { description: e.message }),
  });

  const testMutation = useMutation({
    mutationFn: async (storeId: string) => {
      const { data, error } = await supabase.functions.invoke(
        "test-shopify-connection",
        { body: { store_id: storeId, tenant_id: tenantId } },
      );
      if (error) {
        throw error;
      }
      if (!data?.success) {
        throw new Error(data?.error || "בדיקת החיבור נכשלה");
      }
      return data;
    },
    onSuccess: (data) =>
      toast.success("החיבור תקין", {
        description: data.shop?.name || data.shop?.domain,
      }),
    onError: (e: Error) =>
      toast.error("בדיקת חיבור נכשלה", { description: e.message }),
  });

  const syncMutation = useMutation({
    mutationFn: async (storeId: string) => {
      const { data, error } = await supabase.functions.invoke(
        "sync-shopify-data",
        { body: { store_id: storeId, tenant_id: tenantId } },
      );
      if (error) {
        throw error;
      }
      return data;
    },
    onSuccess: () => {
      toast.success("הסנכרון הושלם");
      queryClient.invalidateQueries({
        queryKey: ["shopify-stores-admin", tenantId],
      });
    },
    onError: (e: Error) =>
      toast.error("שגיאה בסנכרון", { description: e.message }),
  });

  return {
    storesQuery,
    clientsQuery,
    saveMutation,
    deleteMutation,
    testMutation,
    syncMutation,
  };
}
