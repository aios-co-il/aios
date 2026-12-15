import { ArrowLeft, BarChart3 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useTenantPath } from "@/hooks/useTenantPath";

/** Back button and page title. */
export function GoogleAnalyticsHeader() {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  return (
    <div className="flex items-center gap-4">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => navigate(buildPath("integrations"))}
      >
        <ArrowLeft className="h-5 w-5" />
      </Button>
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <BarChart3 className="h-8 w-8 text-orange-500" />
          Google Analytics
        </h1>
        <p className="text-muted-foreground mt-1">
          חיבור לנתוני תנועה ומעקב אתר
        </p>
      </div>
    </div>
  );
}
