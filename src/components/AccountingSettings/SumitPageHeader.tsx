import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useTenantPath } from "@/hooks/useTenantPath";

/** Page title and the way back to the integrations list. */
export function SumitPageHeader() {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();

  return (
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-3xl font-bold">הגדרות Sumit</h1>
        <p className="text-muted-foreground mt-2">
          חבר את המערכת לתוכנת הנהלת החשבונות שלך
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
