import { Button } from "@/components/ui/button";
import { ArrowRight, Store } from "lucide-react";

type ShopifySettingsHeaderProps = {
  onBack: () => void;
};

export function ShopifySettingsHeader({ onBack }: ShopifySettingsHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Store className="h-8 w-8 text-primary" />
          Shopify
        </h1>
        <p className="text-muted-foreground mt-2">
          חיבור חנות Shopify עם Admin API — סנכרון הזמנות, מוצרים ולקוחות לדוחות
        </p>
      </div>
      <Button variant="outline" onClick={onBack}>
        <ArrowRight className="h-4 w-4 ml-2" />
        חזרה לאינטגרציות
      </Button>
    </div>
  );
}
