import { ShoppingBag } from "lucide-react";

export function ShopifyPageHeader() {
  return (
    <div className="flex items-center gap-3">
      <div className="p-3 rounded-xl bg-gradient-to-br from-green-600 to-emerald-500 text-white">
        <ShoppingBag className="h-6 w-6" />
      </div>
      <div>
        <h1 className="text-3xl font-bold">Shopify</h1>
        <p className="text-muted-foreground mt-1">
          חיבור חנות Shopify לסנכרון הזמנות, מוצרים ולקוחות לדוחות המכירות
        </p>
      </div>
    </div>
  );
}
