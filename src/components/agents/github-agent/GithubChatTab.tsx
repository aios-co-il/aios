import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Send, Loader2, AlertTriangle } from "lucide-react";
import type { useGithubAgentActions } from "./useGithubAgentActions";

/** The support chat: send a message and show the agent's reply. */
export function GithubChatTab({
  actions,
}: {
  actions: ReturnType<typeof useGithubAgentActions>;
}) {
  const { sendChat, chatMessage, setChatMessage, chatResponse, isSending } =
    actions;

  return (
    <TabsContent value="chat" className="mt-4 space-y-4">
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <Textarea
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              placeholder="תאר את הבעיה... לדוגמה: 'משתמש X מדווח שאין לו גישה לדשבורד' או 'יש שגיאה בדף הלידים'"
              rows={3}
              onKeyDown={(e) =>
                e.key === "Enter" &&
                !e.shiftKey &&
                (e.preventDefault(), sendChat())
              }
            />
            <Button
              onClick={sendChat}
              disabled={isSending || !chatMessage.trim()}
              className="w-full"
            >
              {isSending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  מנתח...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-1" />
                  שלח
                </>
              )}
            </Button>

            {chatResponse && (
              <Card className="bg-accent/50">
                <CardContent className="pt-4 space-y-3">
                  <p className="text-sm whitespace-pre-wrap">
                    {chatResponse.response}
                  </p>
                  {chatResponse.action_needed && (
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-yellow-500" />
                      <span className="text-sm font-medium">
                        פעולה נדרשת: {chatResponse.action_needed}
                      </span>
                      {chatResponse.requires_approval && (
                        <Badge variant="outline">דורש אישור</Badge>
                      )}
                    </div>
                  )}
                  {chatResponse.severity && (
                    <Badge
                      variant={
                        chatResponse.severity === "high"
                          ? "destructive"
                          : "secondary"
                      }
                    >
                      חומרה: {chatResponse.severity}
                    </Badge>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
