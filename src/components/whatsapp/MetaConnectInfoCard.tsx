import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

/** What the direct Meta connection does, and Meta's limits. */
export function MetaConnectInfoCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          מה קורה בחיבור?
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-muted-foreground">
        <p>
          Meta מציגה את מסך ההרשאה הרשמי ובוחרת Business Portfolio, חשבון WABA
          ומספר.
        </p>
        <p>AIOS נרשמת ל־webhooks ושומרת את החיבור תחת הארגון הנוכחי בלבד.</p>
        <p>
          ב־Coexistence מתבקש מיד סנכרון אנשי קשר והיסטוריה, ועותקי הודעות
          מהטלפון נשמרים בצ׳אט.
        </p>
        <Separator />
        <p className="font-medium text-foreground">
          מגבלות Meta: אין קבוצות; מחוץ לחלון 24 שעות יש לשלוח תבנית מאושרת.
        </p>
      </CardContent>
    </Card>
  );
}
