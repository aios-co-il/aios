import { ArrowLeft, Check, Zap } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTenantPath } from "@/hooks/useTenantPath";

/** Back button, title and the connected badge. */
export function MakeHeader({ isConnected }: { isConnected: boolean }) {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  return (
    <div className="flex items-center gap-4">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => navigate(buildPath("/integrations"))}
      >
        <ArrowLeft className="h-4 w-4" />
      </Button>
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-gradient-to-r from-violet-600 to-purple-700">
          <Zap className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Make.com API</h1>
          <p className="text-muted-foreground">
            חיבור ישיר לחשבון Make.com שלך
          </p>
        </div>
      </div>
      {isConnected && (
        <Badge variant="default" className="bg-green-500 mr-auto">
          <Check className="h-3 w-3 ml-1" />
          מחובר
        </Badge>
      )}
    </div>
  );
}
