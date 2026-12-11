import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StepList, type Step } from "./StepList";

const JSON_BODY = `{
  "table_id": "{{TABLE_ID}}",
  "records": [
    {{#each rows}}
    {
      "date": "{{date}}",
      "source_medium": "{{sessionSource}}/{{sessionMedium}}",
      "sessions": {{sessions}},
      "users": {{totalUsers}},
      "new_users": {{newUsers}},
      "pageviews": {{screenPageViews}},
      "bounce_rate": {{bounceRate}},
      "avg_session_duration": {{averageSessionDuration}}
    }{{#unless @last}},{{/unless}}
    {{/each}}
  ]
}`;

const STEPS: Array<Step> = [
  {
    title: "צור Scenario חדש ב-Make.com",
    body: (
      <p className="text-sm text-muted-foreground">
        לך ל-Scenarios ולחץ על "Create a new scenario"
      </p>
    ),
  },
  {
    title: "הוסף מודול Google Analytics",
    body: (
      <p className="text-sm text-muted-foreground">
        בחר "Google Analytics Data API" → "Run Report". התחבר לחשבון Google שלך
        (פעם אחת בלבד)
      </p>
    ),
  },
  {
    title: "הגדר את הדוח",
    body: (
      <p className="text-sm text-muted-foreground">
        בחר Property, הוסף Dimensions: date, sessionSource, sessionMedium. הוסף
        Metrics: sessions, totalUsers, newUsers, screenPageViews, bounceRate,
        averageSessionDuration
      </p>
    ),
  },
  {
    title: "הוסף מודול HTTP",
    body: (
      <p className="text-sm text-muted-foreground">
        בחר "HTTP" → "Make a request".
        <br />
        Method: POST
        <br />
        URL: הדבק את ה-Webhook URL מלמעלה
        <br />
        Body type: JSON
      </p>
    ),
  },
  {
    title: "הגדר את ה-JSON Body",
    body: (
      <>
        <div className="mt-2 p-3 bg-muted rounded-md">
          <pre className="text-xs overflow-x-auto">{JSON_BODY}</pre>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          החלף את TABLE_ID במזהה הטבלה שלך (תקבל אותו כשתיצור טבלה דינמית)
        </p>
      </>
    ),
  },
  {
    title: "הפעל את ה-Scenario",
    body: (
      <p className="text-sm text-muted-foreground">
        שמור ולחץ "Run once" לבדיקה, או הגדר תזמון (יומי/שבועי)
      </p>
    ),
  },
];

/** How to build the Make.com scenario that posts GA data to the webhook. */
export function MakeScenarioSteps() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>איך ליצור Scenario ב-Make.com</CardTitle>
        <CardDescription>
          הוראות מפורטות ליצירת אוטומציה לסנכרון נתונים
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <StepList
          steps={STEPS}
          circleClassName="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 font-medium shrink-0"
        />
      </CardContent>
    </Card>
  );
}
