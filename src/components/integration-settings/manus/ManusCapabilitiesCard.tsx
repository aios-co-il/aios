import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const CAPABILITIES = [
  "מחקר מעמיק ואיסוף מידע מהאינטרנט",
  "יצירת מצגות ומסמכים",
  "ניתוח נתונים ויצירת דוחות",
  "בניית אתרים ואפליקציות פשוטות",
  "עיצוב גרפי ויצירת תמונות",
  "אוטומציה של תהליכים מורכבים",
];

/** What Manus can do. */
export function ManusCapabilitiesCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>מה Manus יכול לעשות?</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2 text-sm text-muted-foreground">
          {CAPABILITIES.map((item) => (
            <li key={item} className="flex items-center gap-2">
              • {item}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
