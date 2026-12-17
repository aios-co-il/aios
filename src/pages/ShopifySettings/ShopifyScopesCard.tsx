import { Card, CardContent } from "@/components/ui/card";

export function ShopifyScopesCard() {
  return (
    <Card className="border-emerald-200 bg-emerald-50/40 dark:bg-emerald-950/20">
      <CardContent className="p-4 text-sm space-y-2">
        <p className="font-semibold">הרשאות אפליקציה מותאמת (Custom app)</p>
        <p className="text-muted-foreground">
          ב-Shopify Admin → Settings → Apps → Develop apps צרו אפליקציה עם
          scopes:{" "}
          <span dir="ltr" className="font-mono text-xs">
            read_orders, read_products, read_customers
          </span>
          . העתיקו את ה-Admin API access token — הוא נשמר בשרת ולא מוצג בלוגים.
        </p>
      </CardContent>
    </Card>
  );
}
