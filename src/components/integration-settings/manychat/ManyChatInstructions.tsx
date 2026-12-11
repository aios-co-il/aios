import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** Steps to connect a ManyChat flow to the webhook. */
export function ManyChatInstructions() {
  return (
    <Card className="bg-muted/50">
      <CardHeader>
        <CardTitle className="text-base">הוראות התקנה</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <ol className="list-decimal list-inside space-y-2">
          <li>היכנס ל-ManyChat → Settings → API וצור API Token</li>
          <li>הדבק את ה-Token בשדה למעלה</li>
          <li>העתק את ה-Webhook URL</li>
          <li>ב-ManyChat → Flows, צור External Request node</li>
          <li>הדבק את ה-Webhook URL והגדר Method: POST</li>
          <li>
            הוסף Header:{" "}
            <code className="bg-background px-1 rounded">
              apikey:{" "}
              {import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.substring(0, 20)}
              ...
            </code>
          </li>
          <li>טריגר: "User Sends Message"</li>
          <li>שמור והפעל את ה-Flow</li>
        </ol>
      </CardContent>
    </Card>
  );
}
