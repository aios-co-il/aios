import { Check, DollarSign, RefreshCw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SerpApiConnection } from "./useSerpApiConnection";

/** One label / value line. */
function Line({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

/** The connected state: badge, account details, refresh and disconnect. */
export function SerpApiAccountDetails({
  connection,
}: {
  connection: SerpApiConnection;
}) {
  const { accountInfo, disconnect } = connection;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Badge variant="default" className="bg-green-500">
          <Check className="h-3 w-3 mr-1" />
          מחובר
        </Badge>
      </div>
      {accountInfo && (
        <div className="space-y-2 text-sm">
          <Line label="חשבון:">
            <span>{accountInfo.login}</span>
          </Line>
          <Line label="יתרה:">
            <span className="font-medium text-primary flex items-center gap-1">
              <DollarSign className="h-3 w-3" />
              {accountInfo.balance?.toFixed(2)} {accountInfo.currency}
            </span>
          </Line>
          {accountInfo.provider === "serpapi" && (
            <>
              <Line label="תוכנית:">
                <span>{accountInfo.plan}</span>
              </Line>
              <Line label="חיפושים החודש:">
                <span>
                  {accountInfo.this_month_searches} /{" "}
                  {accountInfo.searches_per_month}
                </span>
              </Line>
            </>
          )}
        </div>
      )}
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => connection.refetchAccount()}
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          רענן
        </Button>
        <Button
          variant="destructive"
          size="sm"
          onClick={() => disconnect.mutate()}
          disabled={disconnect.isPending}
        >
          <X className="h-4 w-4 mr-2" />
          נתק
        </Button>
      </div>
    </div>
  );
}
