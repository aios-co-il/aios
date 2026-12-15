import { AlertCircle, ExternalLink, Loader2 } from "lucide-react";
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
import {
  GoogleAnalyticsAccountRow,
  type GoogleAnalyticsIntegration,
} from "./GoogleAnalyticsAccountRow";
import type { GoogleAnalyticsActions } from "./useGoogleAnalyticsActions";

interface DirectApiCardProps {
  integrations: Array<GoogleAnalyticsIntegration>;
  isLoading: boolean;
  actions: GoogleAnalyticsActions;
  onShare: (integration: GoogleAnalyticsIntegration, email: string) => void;
}

/** The connect button's icon: a spinner while connecting. */
function ConnectIcon({ isConnecting }: { isConnecting: boolean }) {
  return isConnecting ? (
    <Loader2 className="h-4 w-4 ml-2 animate-spin" />
  ) : (
    <ExternalLink className="h-4 w-4 ml-2" />
  );
}

/** The card body: loading, the account list with "add another", or the first connect. */
function DirectApiBody({
  integrations,
  isLoading,
  actions,
  onShare,
}: DirectApiCardProps) {
  const { connect, isConnecting } = actions;
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (integrations.length > 0) {
    return (
      <div className="space-y-4">
        {integrations.map((integ) => (
          <GoogleAnalyticsAccountRow
            key={integ.id}
            integration={integ}
            actions={actions}
            onShare={(email) => onShare(integ, email)}
          />
        ))}
        <Button
          variant="outline"
          onClick={() => connect(true)}
          disabled={isConnecting}
          className="w-full border-dashed"
        >
          <ConnectIcon isConnecting={isConnecting} />+ חבר חשבון Google נוסף
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          חיבור ישיר ל-Google Analytics דרך OAuth. אם נתקלת בבעיות הגדרה, ניתן
          להשתמש ב-Make.com כחלופה.
        </AlertDescription>
      </Alert>
      <Button
        onClick={() => connect(false)}
        disabled={isConnecting}
        className="bg-orange-500 hover:bg-orange-600"
      >
        <ConnectIcon isConnecting={isConnecting} />
        התחבר עם Google
      </Button>
    </div>
  );
}

/** Direct OAuth connections: status badge and accounts. */
export function DirectApiCard(props: DirectApiCardProps) {
  const connected = props.integrations.length > 0;
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>חיבור ישיר ל-API</CardTitle>
            <CardDescription>
              חיבור דרך OAuth - דורש הגדרה ב-Google Cloud Console
            </CardDescription>
          </div>
          <Badge
            variant={connected ? "default" : "secondary"}
            className={connected ? "bg-green-500" : ""}
          >
            {connected
              ? `${props.integrations.length} חשבונות מחוברים`
              : "לא מחובר"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <DirectApiBody {...props} />
      </CardContent>
    </Card>
  );
}
