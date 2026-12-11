import { ExternalLink } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StepList, type Step } from "./StepList";

/** A link to enable one Google API. */
function ApiLink({ api, label }: { api: string; label: string }) {
  return (
    <a
      href={`https://console.cloud.google.com/apis/library/${api}.googleapis.com`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary hover:underline"
    >
      {label} <ExternalLink className="h-3 w-3 inline" />
    </a>
  );
}

const STEPS: Array<Step> = [
  {
    title: "הפעל את ה-APIs",
    body: (
      <p className="text-sm text-muted-foreground">
        <ApiLink api="analyticsdata" label="Google Analytics Data API" />
        {" ו-"}
        <ApiLink api="analyticsadmin" label="Google Analytics Admin API" />
      </p>
    ),
  },
  {
    title: "הוסף Scopes",
    body: (
      <p className="text-sm text-muted-foreground">
        ב-OAuth consent screen → Scopes, הוסף:
        <code className="block mt-1 text-xs bg-muted p-1 rounded">
          https://www.googleapis.com/auth/analytics.readonly
        </code>
      </p>
    ),
  },
];

/** The Google Cloud Console settings the direct connection needs. */
export function CloudConsoleSteps() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>הגדרות נדרשות ב-Google Cloud Console</CardTitle>
        <CardDescription>וודא שהגדרות אלו מוגדרות כראוי</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <StepList
          steps={STEPS}
          circleClassName="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-medium"
        />
      </CardContent>
    </Card>
  );
}
