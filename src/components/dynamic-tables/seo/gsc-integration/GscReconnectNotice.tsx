import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";

/** Banner asking to reconnect an expired Google connection. */
export function GscReconnectNotice({
  ownerEmail,
  hasCachedSites,
  onReconnect,
  isPending,
}: {
  ownerEmail: string | null;
  hasCachedSites: boolean;
  onReconnect: () => void;
  isPending: boolean;
}) {
  return (
    <CardContent className="px-4 pb-3 pt-0">
      <div className="rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2 flex items-center justify-between gap-2">
        <p className="text-xs text-amber-800 dark:text-amber-200">
          {`החיבור ל-Google${ownerEmail ? ` של ${ownerEmail}` : ""} פג תוקף — יש להתחבר מחדש`}
          {hasCachedSites ? " (בינתיים מוצגים נכסים אחרונים מהמטמון)" : ""}
        </p>
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-xs"
          onClick={onReconnect}
          disabled={isPending}
        >
          חבר מחדש
        </Button>
      </div>
    </CardContent>
  );
}
