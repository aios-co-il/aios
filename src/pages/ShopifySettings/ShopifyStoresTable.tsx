import { Loader2, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type ShopifyStoreRow = {
  id: string;
  shop_domain: string;
  store_name: string | null;
  is_active: boolean;
  last_sync_at: string | null;
};

type Props = {
  stores: Array<ShopifyStoreRow>;
  isLoading: boolean;
  canManage: boolean;
  syncPending: boolean;
  disconnectPending: boolean;
  onSync: (id: string) => void;
  onDisconnect: (id: string) => void;
};

export function ShopifyStoresTable({
  stores,
  isLoading,
  canManage,
  syncPending,
  disconnectPending,
  onSync,
  onDisconnect,
}: Props) {
  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (!stores.length) {
    return (
      <p className="text-muted-foreground text-sm">
        אין חנויות Shopify מחוברות
      </p>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>חנות</TableHead>
          <TableHead>סטטוס</TableHead>
          <TableHead>סנכרון אחרון</TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        {stores.map((store) => (
          <TableRow key={store.id}>
            <TableCell>
              <div className="font-medium">
                {store.store_name || store.shop_domain}
              </div>
              <div className="text-xs text-muted-foreground" dir="ltr">
                {store.shop_domain}
              </div>
            </TableCell>
            <TableCell>
              <Badge variant={store.is_active ? "default" : "secondary"}>
                {store.is_active ? "פעיל" : "לא פעיל"}
              </Badge>
            </TableCell>
            <TableCell className="text-sm">
              {store.last_sync_at
                ? new Date(store.last_sync_at).toLocaleString("he-IL")
                : "—"}
            </TableCell>
            <TableCell className="text-left space-x-2 space-x-reverse">
              <Button
                size="sm"
                variant="outline"
                disabled={syncPending}
                onClick={() => onSync(store.id)}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
              {canManage && (
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={disconnectPending}
                  onClick={() => onDisconnect(store.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
