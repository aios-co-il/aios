import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/** The "want more integrations?" card at the bottom of the page. */
export function MoreIntegrationsCard() {
  return (
    <Card className="mt-8 border-dashed">
      <CardContent className="pt-6">
        <div className="text-center">
          <MessageCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
          <h3 className="font-semibold mb-2">מעוניין באינטגרציות נוספות?</h3>
          <p className="text-sm text-muted-foreground mb-4">
            נשמח לשמוע איזה ספקי צ'אט נוספים תרצה לראות במערכת
          </p>
          <Button variant="outline" size="sm">
            פנה אלינו
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
