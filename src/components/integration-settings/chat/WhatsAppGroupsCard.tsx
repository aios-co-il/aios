import { Users } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { WhatsAppGroupsState } from "./useWhatsAppGroups";
import { WhatsAppGroupRow } from "./WhatsAppGroupRow";

/** The groups list body: loading, empty, or one row per group. */
function GroupsBody({ state }: { state: WhatsAppGroupsState }) {
  const { groups, toggleGroup } = state;
  if (state.isLoading) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        טוען קבוצות...
      </div>
    );
  }
  if (groups.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>לא נמצאו קבוצות</p>
        <p className="text-sm mt-2">
          קבוצות יווצרו אוטומטית כאשר תגיע הודעה מקבוצה חדשה
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {groups.map((group) => (
        <WhatsAppGroupRow
          key={group.id}
          group={group}
          disabled={toggleGroup.isPending}
          onToggle={(groupId, isBlocked) =>
            toggleGroup.mutate({ groupId, isBlocked })
          }
        />
      ))}
    </div>
  );
}

/** Choose which WhatsApp groups appear in the chat. */
export function WhatsAppGroupsCard({ state }: { state: WhatsAppGroupsState }) {
  return (
    <Card className="mt-8">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-green-500/10">
            <Users className="h-5 w-5 text-green-600" />
          </div>
          <div>
            <CardTitle>ניהול קבוצות WhatsApp</CardTitle>
            <CardDescription>
              בחר אילו קבוצות יופיעו בצ'אט. קבוצות לא מסומנות לא יישמרו
              בדטה-בייס
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <GroupsBody state={state} />
      </CardContent>
    </Card>
  );
}
