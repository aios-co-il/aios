import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Github } from "lucide-react";
import { GithubActionLogTab } from "./github-agent/GithubActionLogTab";
import { GithubApprovalsTab } from "./github-agent/GithubApprovalsTab";
import { GithubChatTab } from "./github-agent/GithubChatTab";
import { GithubSettingsTab } from "./github-agent/GithubSettingsTab";
import { useGithubAgentActions } from "./github-agent/useGithubAgentActions";
import { useGithubAgentData } from "./github-agent/useGithubAgentData";

/** The GitHub agent page: support chat, approval queue, action log and settings. */
export function GithubAgentPanel() {
  const { tenantId } = useCurrentTenant();
  const data = useGithubAgentData(tenantId);
  const actions = useGithubAgentActions(tenantId, data.credential);
  const { approvals } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-gray-900 text-white">
          <Github className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-xl font-bold">GitHub Agent</h2>
          <p className="text-sm text-muted-foreground">
            סוכן אוטומטי לתיקון קוד, ניתוח שגיאות ותמיכה טכנית
          </p>
        </div>
      </div>

      <Tabs defaultValue="chat" dir="rtl">
        <TabsList>
          <TabsTrigger value="chat">צ'אט תמיכה</TabsTrigger>
          <TabsTrigger value="approvals">
            תור אישורים
            {approvals.filter((a: any) => a.status === "pending").length >
              0 && (
              <Badge
                variant="destructive"
                className="mr-1 h-5 w-5 p-0 text-xs flex items-center justify-center"
              >
                {approvals.filter((a: any) => a.status === "pending").length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="log">היסטוריה</TabsTrigger>
          <TabsTrigger value="settings">הגדרות</TabsTrigger>
        </TabsList>

        <GithubChatTab actions={actions} />
        <GithubApprovalsTab data={data} actions={actions} />
        <GithubActionLogTab data={data} />
        <GithubSettingsTab data={data} actions={actions} />
      </Tabs>
    </div>
  );
}
