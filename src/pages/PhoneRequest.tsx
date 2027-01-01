import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { UnsubscribeCard } from "@/components/UnsubscribePage/UnsubscribeCard";
import { useNoIndex } from "@/components/UnsubscribePage/useNoIndex";

const REQUEST_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** The two Android apps, as public/.well-known/assetlinks.json names them. */
const APPS = [
  { name: "לילו", packageName: "co.il.aios.carmen" },
  { name: "זומי", packageName: "co.il.aios.zumi" },
];

/**
 * Where the link of an action on the phone lands when no app caught it (/phone/:id). It reads
 * nothing and needs no sign-in: the app finds the request by its id, for its own signed-in user.
 */
export default function PhoneRequest() {
  useNoIndex();
  const { id = "" } = useParams<{ id: string }>();

  if (!REQUEST_ID.test(id)) {
    return (
      <UnsubscribeCard title="קישור לא תקין">
        <p className="text-muted-foreground">
          כדאי לבקש שוב מלילו או מזומי, ולפתוח את הקישור החדש.
        </p>
      </UnsubscribeCard>
    );
  }
  return (
    <UnsubscribeCard title="הפעולה מחכה באפליקציה בטלפון">
      <p className="text-muted-foreground">
        הקישור נפתח בטלפון אנדרואיד שהאפליקציה מותקנת בו. לוחצים על האפליקציה
        שלכם, והיא תציג את הפעולה לפני שהיא מבצעת אותה.
      </p>
      <div className="flex justify-center gap-3">
        {APPS.map((app) => (
          <Button key={app.packageName} asChild>
            <a href={appLink(id, app.packageName)}>פתיחה ב{app.name}</a>
          </Button>
        ))}
      </div>
    </UnsubscribeCard>
  );
}

/** Opens this same address in one app; without the app, Chrome comes back to this page. */
function appLink(id: string, packageName: string): string {
  const page = `${window.location.host}/phone/${id}`;
  const back = encodeURIComponent(`${window.location.origin}/phone/${id}`);
  return `intent://${page}#Intent;scheme=https;package=${packageName};S.browser_fallback_url=${back};end`;
}
