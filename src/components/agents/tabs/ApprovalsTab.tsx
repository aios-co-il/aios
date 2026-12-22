import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ShieldAlert } from "lucide-react";
import { ApprovalCard } from "./approvals/ApprovalCard";
import { OutboundApprovalCard } from "./approvals/OutboundApprovalCard";
import { useAgentApprovals } from "./approvals/useAgentApprovals";

export function ApprovalsTab({ agent }: { agent: { id: string } }) {
  const [tab, setTab] = useState("pending");
  const { data: items = [], isLoading } = useAgentApprovals(agent.id, tab);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-5 w-5 text-amber-500" />
        <h3 className="font-semibold">אישורים</h3>
        <p className="text-sm text-muted-foreground">
          פעולות שדורשות אישור אנושי לפני ביצוע
        </p>
      </div>

      <OutboundApprovalCard />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="pending">ממתינים</TabsTrigger>
          <TabsTrigger value="history">היסטוריה</TabsTrigger>
        </TabsList>

        <TabsContent value={tab} className="mt-3">
          <ScrollArea className="h-[60vh]">
            <div className="space-y-3 pl-2">
              {isLoading && (
                <p className="text-sm text-muted-foreground">טוען...</p>
              )}
              {!isLoading && items.length === 0 && (
                <Card className="p-8 text-center text-muted-foreground">
                  {tab === "pending" ? "אין בקשות ממתינות" : "אין היסטוריה"}
                </Card>
              )}
              {items.map((it) => (
                <ApprovalCard
                  key={it.id}
                  item={it}
                  canDecide={tab === "pending"}
                />
              ))}
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  );
}
