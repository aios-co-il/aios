import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** How to install the snippet and send custom events. */
export function InstallInstructions() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">הוראות התקנה</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <h4 className="font-medium">1. העתק את הקוד</h4>
          <p className="text-sm text-muted-foreground">
            לחץ על כפתור ההעתקה ליד קוד המעקב של הלקוח הרלוונטי
          </p>
        </div>
        <div className="space-y-2">
          <h4 className="font-medium">2. הדבק באתר</h4>
          <p className="text-sm text-muted-foreground">
            הדבק את הקוד בתוך תג &lt;head&gt; או לפני סגירת &lt;/body&gt; בכל
            דפי האתר
          </p>
        </div>
        <div className="space-y-2">
          <h4 className="font-medium">3. בדוק שהכל עובד</h4>
          <p className="text-sm text-muted-foreground">
            גלוש לאתר ובדוק שאתה רואה נתונים מתחילים להגיע לדשבורד
          </p>
        </div>
        <div className="space-y-2">
          <h4 className="font-medium">מעקב אירועים מותאם אישית (אופציונלי)</h4>
          <pre className="bg-muted p-3 rounded text-xs" dir="ltr">
            {`// שלח אירוע מותאם אישית
MCAnalytics.track('button_click', { 
  button_name: 'signup',
  page: 'homepage' 
});

// זהה מבקר (מקשר להיסטוריה)
MCAnalytics.identify({ 
  email: 'user@example.com',
  phone: '0501234567',
  name: 'ישראל ישראלי'
});`}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}
