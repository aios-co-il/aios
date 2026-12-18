import { readActionDetails } from "../tabs/runs/actionDetails";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TabsContent } from "@/components/ui/tabs";
import type { useGithubAgentData } from "./useGithubAgentData";

/** The agent's recent actions. */
export function GithubActionLogTab({
  data,
}: {
  data: ReturnType<typeof useGithubAgentData>;
}) {
  const { actionLog } = data;

  return (
    <TabsContent value="log" className="mt-4 space-y-2">
      {actionLog.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-muted-foreground py-8">
            אין היסטוריה עדיין
          </CardContent>
        </Card>
      ) : (
        actionLog.map((log) => (
          <div
            key={log.id}
            className="flex items-center gap-3 p-3 rounded-lg border text-sm"
          >
            <Badge
              variant={
                log.status === "success"
                  ? "default"
                  : log.status === "error"
                    ? "destructive"
                    : "secondary"
              }
              className="shrink-0"
            >
              {log.action_type}
            </Badge>
            <span className="flex-1 text-muted-foreground truncate">
              {readActionDetails(log.action_details).message ||
                readActionDetails(log.action_details).error ||
                JSON.stringify(log.action_details).substring(0, 100)}
            </span>
            <span className="text-xs text-muted-foreground shrink-0">
              {new Date(log.created_at).toLocaleDateString("he-IL", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
        ))
      )}
    </TabsContent>
  );
}
