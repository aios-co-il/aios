import { Code } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

/** Shown before any client has a tracking code. */
export function EmptyTrackingCodes() {
  return (
    <Card>
      <CardContent className="py-12 text-center">
        <Code className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-lg font-medium mb-2">אין קודי מעקב עדיין</h3>
        <p className="text-muted-foreground mb-4">
          צור קוד מעקב ללקוח הראשון שלך
        </p>
      </CardContent>
    </Card>
  );
}
