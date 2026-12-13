import { useNavigate } from "react-router-dom";
import { ArrowRight, MessageCircle, ShieldCheck } from "lucide-react";
import { useTenantPath } from "@/hooks/useTenantPath";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/** The full-page header: back to integrations, the title and the official badge. */
export function SettingsHeader() {
  const { buildPath } = useTenantPath();
  const navigate = useNavigate();
  return (
    <>
      <Button
        variant="ghost"
        onClick={() => navigate(buildPath("/integrations"))}
        className="mb-6"
      >
        <ArrowRight className="ml-2 h-4 w-4" />
        חזרה לאינטגרציות
      </Button>

      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <div className="rounded-xl bg-gradient-to-br from-emerald-500 to-green-700 p-2.5">
              <MessageCircle className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold">WhatsApp Business הרשמי</h1>
              <p className="text-muted-foreground">
                חיבור ישיר ל־Meta WhatsApp Cloud API
              </p>
            </div>
          </div>
        </div>
        <Badge
          variant="outline"
          className="gap-1.5 border-emerald-500/40 text-emerald-700"
        >
          <ShieldCheck className="h-4 w-4" />
          API רשמי של Meta
        </Badge>
      </div>
    </>
  );
}
