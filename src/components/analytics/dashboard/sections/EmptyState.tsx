import { Globe } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

/** Shown while the site has no sessions in the range. */
export function EmptyState() {
  return (
    <div dir="rtl">
      <Card>
        <CardContent className="py-12 text-center">
          <Globe className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">אין נתונים עדיין</h3>
          <p className="text-muted-foreground">
            התקן את קוד המעקב באתר כדי להתחיל לאסוף נתונים
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
