import { Flame, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

type Props = { displayPhone?: string; qualityRating?: string | null };

/** The panel's title, the line it warms and the rules before a mass send. */
export function WarmingIntro({ displayPhone, qualityRating }: Props) {
  return (
    <>
      <div>
        <h3 className="flex items-center gap-2 font-semibold">
          <Flame className="h-4 w-4 text-orange-600" />
          חימום מספר / אישור קבלת לידים
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          שולח תבנית אישור מאושרת לנמענים רלוונטיים, מתעד opt-in, ועונה אוטומטית
          על פניות נכנסות. מספר: <span dir="ltr">{displayPhone || "—"}</span>
          {qualityRating ? ` · איכות ${qualityRating}` : ""}
        </p>
      </div>

      <Alert>
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>לפני שליחה מסיבית</AlertTitle>
        <AlertDescription className="text-xs space-y-1">
          <p>
            1) צרו/המתינו לאישור תבנית{" "}
            <code dir="ltr">lead_optin_confirm_he</code> ב-Meta.
          </p>
          <p>
            2) העדיפו מספר עם Quality Rating ירוק (למשל DMM +972-77) אחרי
            Billing תקין.
          </p>
          <p>
            3) שליחה דורשת הקלדת משפט אישור + מספר נמענים מדויק — אין שליחה
            בטעות.
          </p>
          <p>4) אל תריצו מחדש על כשלונות 131049/131042 — זה מחמיר את Meta.</p>
        </AlertDescription>
      </Alert>
    </>
  );
}
