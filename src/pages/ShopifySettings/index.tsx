import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useUserRole } from "@/hooks/useUserRole";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { ShopifyConnectCard } from "./ShopifyConnectCard";
import { ShopifyPageHeader } from "./ShopifyPageHeader";
import { ShopifyStoresTable, type ShopifyStoreRow } from "./ShopifyStoresTable";

export default function ShopifySettings() {
  const { tenantId } = useCurrentTenant();
  const { isOwner, isAgencyOwner, isTeamManager, isSuperAdmin } = useUserRole();
  const canManage = isOwner || isAgencyOwner || isTeamManager || isSuperAdmin;
  const queryClient = useQueryClient();
  const [shopDomain, setShopDomain] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [storeName, setStoreName] = useState("");

  const { data: stores = [], isLoading } = useQuery({
    queryKey: ["shopify-stores", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("shopify_stores" as any)
        .select(
          "id, shop_domain, store_name, is_active, sync_enabled, last_sync_at, client_id",
        )
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false });
      if (error) {
        throw error;
      }
      return (data ?? []) as unknown as Array<ShopifyStoreRow>;
    },
    enabled: !!tenantId,
  });

  const connectMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke(
        "manage-shopify-store",
        {
          body: {
            action: "connect",
            shop_domain: shopDomain,
            admin_access_token: accessToken,
            store_name: storeName || undefined,
          },
        },
      );
      if (error) {
        throw error;
      }
      if (data?.error) {
        throw new Error(data.error);
      }
    },
    onSuccess: () => {
      toast.success("חנות Shopify חוברה בהצלחה");
      setAccessToken("");
      void queryClient.invalidateQueries({
        queryKey: ["shopify-stores", tenantId],
      });
    },
    onError: (e: Error) => toast.error(e.message || "חיבור נכשל"),
  });

  const disconnectMutation = useMutation({
    mutationFn: async (storeId: string) => {
      const { data, error } = await supabase.functions.invoke(
        "manage-shopify-store",
        { body: { action: "disconnect", store_id: storeId } },
      );
      if (error) {
        throw error;
      }
      if (data?.error) {
        throw new Error(data.error);
      }
    },
    onSuccess: () => {
      toast.success("החנות נותקה");
      void queryClient.invalidateQueries({
        queryKey: ["shopify-stores", tenantId],
      });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const syncMutation = useMutation({
    mutationFn: async (storeId: string) => {
      const { data, error } = await supabase.functions.invoke(
        "sync-shopify-data",
        { body: { store_id: storeId } },
      );
      if (error) {
        throw error;
      }
      if (data?.error) {
        throw new Error(data.error);
      }
    },
    onSuccess: () => {
      toast.success("סנכרון הושלם");
      void queryClient.invalidateQueries({
        queryKey: ["shopify-stores", tenantId],
      });
    },
    onError: (e: Error) => toast.error(e.message || "סנכרון נכשל"),
  });

  return (
    <div className="h-full overflow-y-auto" dir="rtl">
      <div className="container mx-auto p-6 max-w-4xl space-y-6">
        <ShopifyPageHeader />
        {canManage && (
          <ShopifyConnectCard
            shopDomain={shopDomain}
            storeName={storeName}
            accessToken={accessToken}
            isPending={connectMutation.isPending}
            onShopDomain={setShopDomain}
            onStoreName={setStoreName}
            onAccessToken={setAccessToken}
            onConnect={() => connectMutation.mutate()}
          />
        )}
        <Card>
          <CardHeader>
            <CardTitle>חנויות מחוברות</CardTitle>
          </CardHeader>
          <CardContent>
            <ShopifyStoresTable
              stores={stores}
              isLoading={isLoading}
              canManage={canManage}
              syncPending={syncMutation.isPending}
              disconnectPending={disconnectMutation.isPending}
              onSync={(id) => syncMutation.mutate(id)}
              onDisconnect={(id) => disconnectMutation.mutate(id)}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
