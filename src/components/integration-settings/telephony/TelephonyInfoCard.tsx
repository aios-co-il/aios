import { Card, CardContent } from "@/components/ui/card";

/** How click-to-call works. */
export function TelephonyInfoCard() {
  return (
    <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-800">
      <CardContent className="p-4">
        <h4 className="font-semibold mb-2">📞 איך זה עובד?</h4>
        <ul className="text-sm text-muted-foreground space-y-1.5 list-disc list-inside">
          <li>לחיצה על אייקון הטלפון בכרטיסיית ליד/לקוח תפתח דיאלוג שיחה</li>
          <li>המערכת מתקשרת קודם אליך (למספר האישי) ואז מחברת ללקוח</li>
          <li>הלקוח רואה את המספר הוירטואלי כמספר מתקשר</li>
          <li>שיחות מוקלטות אוטומטית (אם מופעל) ונשמרות בהיסטוריה</li>
        </ul>
      </CardContent>
    </Card>
  );
}
