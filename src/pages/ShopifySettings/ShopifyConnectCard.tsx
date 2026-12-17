import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  shopDomain: string;
  storeName: string;
  accessToken: string;
  isPending: boolean;
  onShopDomain: (v: string) => void;
  onStoreName: (v: string) => void;
  onAccessToken: (v: string) => void;
  onConnect: () => void;
};

export function ShopifyConnectCard({
  shopDomain,
  storeName,
  accessToken,
  isPending,
  onShopDomain,
  onStoreName,
  onAccessToken,
  onConnect,
}: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>חיבור חנות חדשה</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          צרו Custom App ב-Shopify Admin והעתיקו Admin API access token עם
          read_orders, read_products, read_customers.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="shop-domain">דומיין חנות</Label>
            <Input
              id="shop-domain"
              placeholder="my-brand.myshopify.com"
              value={shopDomain}
              onChange={(e) => onShopDomain(e.target.value)}
              dir="ltr"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="store-name">שם תצוגה (אופציונלי)</Label>
            <Input
              id="store-name"
              value={storeName}
              onChange={(e) => onStoreName(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="admin-token">Admin API access token</Label>
          <Input
            id="admin-token"
            type="password"
            autoComplete="off"
            value={accessToken}
            onChange={(e) => onAccessToken(e.target.value)}
            dir="ltr"
          />
        </div>
        <Button
          disabled={isPending || !shopDomain || !accessToken}
          onClick={onConnect}
        >
          {isPending && <Loader2 className="h-4 w-4 ml-2 animate-spin" />}
          חבר חנות
        </Button>
      </CardContent>
    </Card>
  );
}
