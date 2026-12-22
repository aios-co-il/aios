import { Key, MessageSquare, Save } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SyncManyChatDialog } from "@/components/forms/SyncManyChatDialog";
import { useTenantPath } from "@/hooks/useTenantPath";
import { ManyChatConnectionFields } from "./ManyChatConnectionFields";
import { ManyChatInstructions } from "./ManyChatInstructions";
import { MeetingSettings } from "./MeetingSettings";
import type { ManyChatIntegrationState } from "./useManyChatIntegration";
import { useSaveManyChat } from "./useSaveManyChat";

/** The settings tab: connection, instructions, meeting settings and save. */
export function ManyChatSettingsTab({
  tenantId,
  state,
}: {
  tenantId: string | null | undefined;
  state: ManyChatIntegrationState;
}) {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  const save = useSaveManyChat(tenantId, state);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Key className="h-5 w-5" />
          הגדרות ManyChat
        </CardTitle>
        <CardDescription>
          חבר את חשבון ה-ManyChat שלך כדי לאפשר צ'אט עם לקוחות
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <ManyChatConnectionFields state={state} />
        <ManyChatInstructions />
        <MeetingSettings state={state} />
        {state.isActive && (
          <div className="mt-4">
            <SyncManyChatDialog />
          </div>
        )}
        <Button
          variant="outline"
          onClick={() => navigate(buildPath("chat"))}
          className="w-full"
        >
          <MessageSquare className="h-4 w-4 ml-2" />
          חזרה לצ'אט
        </Button>
        <Button
          onClick={() => save.mutate()}
          disabled={
            (!state.apiKey.trim() && !state.hasCredential) ||
            save.isPending ||
            state.isLoading
          }
          className="w-full"
        >
          <Save className="h-4 w-4 ml-2" />
          שמור הגדרות
        </Button>
      </CardContent>
    </Card>
  );
}
