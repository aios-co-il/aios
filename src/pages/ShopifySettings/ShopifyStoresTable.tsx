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
import { CheckCircle2, Loader2, RefreshCw, Trash2 } from "lucide-react";
import type { ClientOpt, ShopifyStoreRow } from "./types";

type ShopifyStoresTableProps = {
  stores: Array<ShopifyStoreRow>;
  clients: Array<ClientOpt>;
  canManage: boolean;
  testing: boolean;
  syncing: boolean;
  onTest: (id: string) => void;
  onSync: (id: string) => void;
  onEdit: (store: ShopifyStoreRow) => void;
  onDelete: (id: string) => void;
};

export function ShopifyStoresTable({
  stores,
  clients,
  canManage,
  testing,
  syncing,
  onTest,
  onSync,
  onEdit,
  onDelete,
}: ShopifyStoresTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>חנות</TableHead>
          <TableHead>לקוח</TableHead>
          <TableHead>סנכרון אחרון</TableHead>
          <TableHead>סטטוס</TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        {stores.map((store) => {
          const client = clients.find((c) => c.id === store.client_id);
          return (
            <TableRow key={store.id}>
              <TableCell>
                <div className="font-medium">
                  {store.store_name || store.shop_domain}
                </div>
                <div className="text-xs text-muted-foreground" dir="ltr">
                  {store.shop_domain}
                </div>
              </TableCell>
              <TableCell>{client?.name || "—"}</TableCell>
              <TableCell className="text-sm">
                {store.last_sync_at
                  ? new Date(store.last_sync_at).toLocaleString("he-IL")
                  : "טרם סונכרן"}
              </TableCell>
              <TableCell>
                <Badge variant={store.sync_enabled ? "default" : "secondary"}>
                  {store.sync_enabled ? "סנכרון פעיל" : "ידני"}
                </Badge>
              </TableCell>
              <TableCell className="text-left space-x-2 space-x-reverse">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={testing}
                  onClick={() => onTest(store.id)}
                >
                  <CheckCircle2 className="h-4 w-4" />
                </Button>
                {canManage && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={syncing}
                      onClick={() => onSync(store.id)}
                    >
                      {syncing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onEdit(store)}
                    >
                      עריכה
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDelete(store.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
