import { Share2, Webhook } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ActiveBadge } from "./ActiveBadge";
import type { PermittedGreenApi } from "./usePermittedGreenApi";

/** Green API integrations other users shared with this user; hidden when none. */
export function SharedIntegrations({
  integrations,
}: {
  integrations: PermittedGreenApi;
}) {
  if (integrations.length === 0) {
    return null;
  }
  return (
    <Card className="mt-8">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Share2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle>אינטגרציות משותפות איתך</CardTitle>
            <CardDescription>
              אינטגרציות שמשתמשים אחרים שיתפו איתך לשימוש באוטומציות
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {integrations.map((integration) => (
            <div
              key={integration.id}
              className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="p-2 rounded-lg bg-green-500/10">
                  <Webhook className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Green API</span>
                    <Badge
                      variant="secondary"
                      className="bg-primary/10 text-primary"
                    >
                      גישה משותפת
                    </Badge>
                    <ActiveBadge isActive={!!integration.is_active} />
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    שותף על ידי:{" "}
                    {integration.owner_profile?.full_name ||
                      integration.owner_profile?.email ||
                      "משתמש לא ידוע"}
                  </p>
                </div>
              </div>
              <Badge variant="outline">לשימוש באוטומציות</Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
