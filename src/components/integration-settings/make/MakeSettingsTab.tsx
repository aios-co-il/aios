import { ExternalLink } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MakeCredentialsFields } from "./MakeCredentialsFields";
import { MakeSettingsActions } from "./MakeSettingsActions";
import { MakeTemplatePickers } from "./MakeTemplatePickers";
import type { MakeIntegrationState } from "./useMakeIntegration";

/** The connection settings card. */
function ConnectionCard({ state }: { state: MakeIntegrationState }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>הגדרות חיבור</CardTitle>
        <CardDescription>
          הזן את פרטי ה-API של Make.com. ניתן למצוא אותם ב-
          <a
            href="https://www.make.com/en/api-documentation"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline mx-1"
          >
            הגדרות API של Make
            <ExternalLink className="h-3 w-3 inline mr-1" />
          </a>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <MakeCredentialsFields state={state} />
        <MakeTemplatePickers state={state} />
        <MakeSettingsActions state={state} />
      </CardContent>
    </Card>
  );
}

/** How to get an API token. */
function InstructionsCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>איך להשיג API Token?</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
          <li>היכנס לחשבון Make.com שלך</li>
          <li>לחץ על תמונת הפרופיל בפינה הימנית העליונה</li>
          <li>בחר "Profile"</li>
          <li>עבור ללשונית "API"</li>
          <li>לחץ על "Add token" ליצירת Token חדש</li>
          <li>העתק את ה-Token והדבק כאן</li>
        </ol>
        <div className="pt-2">
          <a
            href="https://www.make.com/en/help/apps/api-documentation"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-primary hover:underline flex items-center gap-1"
          >
            <ExternalLink className="h-3 w-3" />
            תיעוד API של Make.com
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

/** The settings tab: connection form and instructions. */
export function MakeSettingsTab({ state }: { state: MakeIntegrationState }) {
  return (
    <>
      <ConnectionCard state={state} />
      <InstructionsCard />
    </>
  );
}
