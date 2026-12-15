import { AlertCircle, CheckCircle2, Loader2, Zap } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useTenantPath } from "@/hooks/useTenantPath";
import type { GaMakeConnection } from "./useGaMakeConnection";
import { WebhookUrlField } from "./WebhookUrlField";

/** An alert that sends the user to the Make.com settings page. */
function GoToMake({ text, action }: { text: string; action: string }) {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  return (
    <Alert>
      <AlertCircle className="h-4 w-4" />
      <AlertDescription>
        {text}
        <Button
          variant="link"
          className="p-0 h-auto mr-2"
          onClick={() => navigate(buildPath("make-settings"))}
        >
          {action}
        </Button>
      </AlertDescription>
    </Alert>
  );
}

/** Connected Make.com: the webhook URL and whether the GA template is set. */
function ConnectedBody({ hasGaTemplate }: { hasGaTemplate: boolean }) {
  return (
    <div className="space-y-6">
      <Alert className="bg-green-50 border-green-200">
        <CheckCircle2 className="h-4 w-4 text-green-600" />
        <AlertDescription className="text-green-800">
          Make.com מחובר! עכשיו צור Scenario לסנכרון נתוני Google Analytics
        </AlertDescription>
      </Alert>
      <WebhookUrlField />
      {hasGaTemplate ? (
        <Alert className="bg-purple-50 border-purple-200">
          <CheckCircle2 className="h-4 w-4 text-purple-600" />
          <AlertDescription className="text-purple-800">
            Template Scenario מוגדר! המערכת תשכפל אותו אוטומטית לכל טבלת GA
            חדשה.
          </AlertDescription>
        </Alert>
      ) : (
        <GoToMake
          text="הגדר Template Scenario בהגדרות Make.com לשכפול אוטומטי"
          action="הגדר Template"
        />
      )}
    </div>
  );
}

/** Connecting GA through Make.com. */
export function MakeConnectionCard({ make }: { make: GaMakeConnection }) {
  const { isLoading, hasMakeConnection, hasGaTemplate } = make;
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-purple-500" />
              חיבור דרך Make.com
            </CardTitle>
            <CardDescription>
              פשוט יותר - Make.com מטפל ב-OAuth עבורך
            </CardDescription>
          </div>
          <Badge
            variant={hasMakeConnection ? "default" : "secondary"}
            className={hasMakeConnection ? "bg-green-500" : ""}
          >
            {hasMakeConnection ? "Make.com מחובר" : "לא מחובר"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : hasMakeConnection ? (
          <ConnectedBody hasGaTemplate={hasGaTemplate} />
        ) : (
          <GoToMake
            text="נא לחבר קודם את Make.com בהגדרות האינטגרציות"
            action="עבור להגדרות Make.com"
          />
        )}
      </CardContent>
    </Card>
  );
}
