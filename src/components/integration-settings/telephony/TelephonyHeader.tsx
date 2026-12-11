import { ArrowRight, Phone } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useTenantPath } from "@/hooks/useTenantPath";

/** Page title with the way back to the integrations list. */
export function TelephonyHeader() {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  return (
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Phone className="h-8 w-8 text-primary" />
          הגדרות מרכזיה (Paycall)
        </h1>
        <p className="text-muted-foreground mt-2">
          הגדר את פרטי הטלפוניה שלך לביצוע וקבלת שיחות דרך המערכת
        </p>
      </div>
      <Button
        variant="outline"
        onClick={() => navigate(buildPath("integrations"))}
      >
        <ArrowRight className="h-4 w-4 ml-2" />
        חזרה לאינטגרציות
      </Button>
    </div>
  );
}
