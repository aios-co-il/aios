import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useUserRole } from "@/hooks/useUserRole";
import { useTenantPath } from "@/hooks/useTenantPath";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Plus } from "lucide-react";
import { ShopifySettingsHeader } from "./ShopifySettingsHeader";
import { ShopifyScopesCard } from "./ShopifyScopesCard";
import { ShopifyStoreDialog } from "./ShopifyStoreDialog";
import { ShopifyStoresTable } from "./ShopifyStoresTable";
import type { ShopifyStoreRow } from "./types";
import { useShopifyStoresAdmin } from "./useShopifyStoresAdmin";

export default function ShopifySettings() {
  const { tenantId } = useCurrentTenant();
  const { isOwner, isAgencyOwner, isTeamManager, isSuperAdmin } = useUserRole();
  const canManage = isOwner || isAgencyOwner || isTeamManager || isSuperAdmin;
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ShopifyStoreRow | null>(null);
  const [shopDomain, setShopDomain] = useState("");
  const [storeName, setStoreName] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [syncEnabled, setSyncEnabled] = useState(true);
  const [clientId, setClientId] = useState("");

  const {
    storesQuery,
    clientsQuery,
    saveMutation,
    deleteMutation,
    testMutation,
    syncMutation,
  } = useShopifyStoresAdmin(tenantId);

  function resetForm() {
    setEditing(null);
    setShopDomain("");
    setStoreName("");
    setAccessToken("");
    setSyncEnabled(true);
    setClientId("");
  }

  function openEdit(store: ShopifyStoreRow) {
    setEditing(store);
    setShopDomain(store.shop_domain);
    setStoreName(store.store_name || "");
    setAccessToken("");
    setSyncEnabled(store.sync_enabled);
    setClientId(store.client_id || "");
    setDialogOpen(true);
  }

  const stores = storesQuery.data || [];
  const clients = clientsQuery.data || [];

  return (
    <div className="container mx-auto p-6 space-y-6" dir="rtl">
      <ShopifySettingsHeader
        onBack={() => navigate(buildPath("integrations"))}
      />

      <ShopifyScopesCard />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>חנויות מחוברות</CardTitle>
            <CardDescription>
              {canManage
                ? "מנהלי דייר יכולים להוסיף ולערוך חנויות. שאר החברים רואים נתונים בלבד."
                : "תצוגה בלבד — לעריכה פנו למנהל הדייר."}
            </CardDescription>
          </div>
          {canManage && (
            <Button
              onClick={() => {
                resetForm();
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4 ml-2" />
              חנות חדשה
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {storesQuery.isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : stores.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              אין חנויות Shopify מחוברות עדיין.
            </p>
          ) : (
            <ShopifyStoresTable
              stores={stores}
              clients={clients}
              canManage={canManage}
              testing={testMutation.isPending}
              syncing={syncMutation.isPending}
              onTest={(id) => testMutation.mutate(id)}
              onSync={(id) => syncMutation.mutate(id)}
              onEdit={openEdit}
              onDelete={(id) => deleteMutation.mutate(id)}
            />
          )}
        </CardContent>
      </Card>

      {canManage && (
        <ShopifyStoreDialog
          open={dialogOpen}
          onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) {
              resetForm();
            }
          }}
          editing={editing}
          shopDomain={shopDomain}
          setShopDomain={setShopDomain}
          storeName={storeName}
          setStoreName={setStoreName}
          accessToken={accessToken}
          setAccessToken={setAccessToken}
          syncEnabled={syncEnabled}
          setSyncEnabled={setSyncEnabled}
          clientId={clientId}
          setClientId={setClientId}
          clients={clients}
          saving={saveMutation.isPending}
          onSave={() =>
            saveMutation.mutate({
              shopDomain,
              storeName,
              accessToken,
              syncEnabled,
              clientId,
              editing,
            })
          }
        />
      )}
    </div>
  );
}
