import { readExecutionResult } from "../tabs/approvals/executionResult";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";
import { Github, CheckCircle, XCircle } from "lucide-react";
import { ApprovalStatusBadge } from "./ApprovalStatusBadge";
import type { useGithubAgentActions } from "./useGithubAgentActions";
import type { useGithubAgentData } from "./useGithubAgentData";

/** The approval queue with approve and reject. */
export function GithubApprovalsTab({
  data,
  actions,
}: {
  data: ReturnType<typeof useGithubAgentData>;
  actions: ReturnType<typeof useGithubAgentActions>;
}) {
  const { approvals } = data;
  const { handleApproval } = actions;

  return (
    <TabsContent value="approvals" className="mt-4 space-y-3">
      {approvals.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-muted-foreground py-8">
            אין פעולות ממתינות לאישור
          </CardContent>
        </Card>
      ) : (
        approvals.map((approval) => (
          <Card
            key={approval.id}
            className={
              approval.status === "pending" ? "border-yellow-500/50" : ""
            }
          >
            <CardContent className="pt-4">
              <div className="flex items-start justify-between">
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">
                      {approval.title}
                    </span>
                    <ApprovalStatusBadge status={approval.status} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {approval.description}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(approval.created_at).toLocaleDateString("he-IL", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                {approval.status === "pending" && (
                  <div className="flex gap-2 shrink-0">
                    <Button
                      size="sm"
                      onClick={() =>
                        handleApproval(approval.id, "approve_action")
                      }
                    >
                      <CheckCircle className="h-4 w-4 mr-1" />
                      אשר
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleApproval(approval.id, "reject_action")
                      }
                    >
                      <XCircle className="h-4 w-4 mr-1" />
                      דחה
                    </Button>
                  </div>
                )}
                {approval.status === "executed" &&
                  readExecutionResult(approval.execution_result).pr_url && (
                    <a
                      href={
                        readExecutionResult(approval.execution_result).pr_url
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button size="sm" variant="outline">
                        <Github className="h-4 w-4 mr-1" />
                        PR
                      </Button>
                    </a>
                  )}
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </TabsContent>
  );
}
