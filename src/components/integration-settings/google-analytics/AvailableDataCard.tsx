import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const METRICS = [
  { label: "Sessions", desc: "מספר הביקורים" },
  { label: "Users", desc: "מבקרים ייחודיים" },
  { label: "New Users", desc: "מבקרים חדשים" },
  { label: "Pageviews", desc: "צפיות בדפים" },
  { label: "Bounce Rate", desc: "אחוז נטישה" },
  { label: "Avg Duration", desc: "זמן ממוצע באתר" },
  { label: "Pages/Session", desc: "דפים לביקור" },
  { label: "Source/Medium", desc: "מקורות תנועה" },
];

/** The metrics a GA sync brings in. */
export function AvailableDataCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>נתונים זמינים</CardTitle>
        <CardDescription>הנתונים שיסונכרנו מ-Google Analytics</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {METRICS.map((item) => (
            <div key={item.label} className="p-3 bg-muted/50 rounded-lg">
              <p className="font-medium text-sm">{item.label}</p>
              <p className="text-xs text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
