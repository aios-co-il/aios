import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CardTitle } from "@/components/ui/card";

/** Card title with the connected Google account and a shared-org badge. */
export function GscCardTitle({
  email,
  isFallback,
}: {
  email?: string;
  isFallback: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Search className="h-4 w-4 text-primary" />
      <CardTitle className="text-sm font-medium">
        Google Search Console
      </CardTitle>
      <Badge variant="secondary" className="text-xs">
        {email || "מחובר"}
      </Badge>
      {isFallback && (
        <Badge variant="outline" className="text-xs">
          GSC משותף בארגון
        </Badge>
      )}
    </div>
  );
}
