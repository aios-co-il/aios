import { Link2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/** Call to action shown when no GSC connection is available. */
export function GscConnectCard({
  onConnect,
  isPending,
}: {
  onConnect: () => void;
  isPending: boolean;
}) {
  return (
    <Card className="border-dashed border-primary/30">
      <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <Search className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            חבר Google Search Console כדי להשלים נתוני קליקים, חשיפות ו-CTR
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onConnect}
          disabled={isPending}
          className="gap-2"
        >
          <Link2 className="h-4 w-4" />
          {isPending ? "מתחבר..." : "חבר GSC"}
        </Button>
      </CardContent>
    </Card>
  );
}
