import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import type { ClientOpt, ShopifyStoreRow } from "./types";

type ShopifyStoreDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: ShopifyStoreRow | null;
  shopDomain: string;
  setShopDomain: (v: string) => void;
  storeName: string;
  setStoreName: (v: string) => void;
  accessToken: string;
  setAccessToken: (v: string) => void;
  syncEnabled: boolean;
  setSyncEnabled: (v: boolean) => void;
  clientId: string;
  setClientId: (v: string) => void;
  clients: Array<ClientOpt>;
  saving: boolean;
  onSave: () => void;
};

export function ShopifyStoreDialog({
  open,
  onOpenChange,
  editing,
  shopDomain,
  setShopDomain,
  storeName,
  setStoreName,
  accessToken,
  setAccessToken,
  syncEnabled,
  setSyncEnabled,
  clientId,
  setClientId,
  clients,
  saving,
  onSave,
}: ShopifyStoreDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl">
        <DialogHeader>
          <DialogTitle>
            {editing ? "עריכת חנות" : "חיבור חנות Shopify"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>דומיין החנות (myshopify.com)</Label>
            <Input
              dir="ltr"
              placeholder="my-brand.myshopify.com"
              value={shopDomain}
              onChange={(e) => setShopDomain(e.target.value)}
              disabled={!!editing}
            />
          </div>
          <div className="space-y-2">
            <Label>שם תצוגה (אופציונלי)</Label>
            <Input
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Admin API access token</Label>
            <Input
              dir="ltr"
              type="password"
              placeholder={editing ? "השאירו ריק כדי לא לשנות" : "shpat_…"}
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>לקוח מקושר (לדוחות CRM)</Label>
            <Select
              value={clientId || "none"}
              onValueChange={(v) => setClientId(v === "none" ? "" : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="בחרו לקוח" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">ללא</SelectItem>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between">
            <Label>סנכרון אוטומטי</Label>
            <Switch checked={syncEnabled} onCheckedChange={setSyncEnabled} />
          </div>
          <Button className="w-full" disabled={saving} onClick={onSave}>
            {saving && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
            שמירה
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
