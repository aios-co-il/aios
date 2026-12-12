import type { Tables } from "@/integrations/supabase/types";
import { useState } from "react";
import { Plus, UserCog } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useTenant } from "@/contexts/TenantContext";
import {
  useUserProfiles,
  type ProfileDraft,
} from "./user-profiles/useUserProfiles";
import { ProfileCard } from "./user-profiles/ProfileCard";
import { ProfileEditDialog } from "./user-profiles/ProfileEditDialog";

/** What Carmen knows about each contact: list, edit, create and delete. */
export function UserProfilesTab({ agent }: { agent: Tables<"ai_agents"> }) {
  const { currentTenantId } = useTenant();
  const [editing, setEditing] = useState<ProfileDraft | null>(null);
  const [creating, setCreating] = useState(false);
  const close = () => {
    setEditing(null);
    setCreating(false);
  };
  const { list, save, del } = useUserProfiles(agent.id, currentTenantId, close);
  const { data: profiles = [], isLoading } = list;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <UserCog className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">פרופילי משתמשים</h3>
          <Badge variant="secondary">{profiles.length}</Badge>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditing({ contact_phone: "", display_name: "", profile: "{}" });
            setCreating(true);
          }}
        >
          <Plus className="h-4 w-4 ml-1" /> חדש
        </Button>
      </div>

      <ScrollArea className="h-[60vh]">
        <div className="space-y-2 pl-2">
          {isLoading && (
            <p className="text-sm text-muted-foreground">טוען...</p>
          )}
          {!isLoading && profiles.length === 0 && (
            <Card className="p-8 text-center text-muted-foreground">
              אין פרופילים. כרמן בונה אותם אוטומטית במהלך שיחות, או צור ידנית.
            </Card>
          )}
          {profiles.map((p) => (
            <ProfileCard
              key={p.id}
              p={p}
              onOpen={() =>
                setEditing({
                  ...p,
                  profile: JSON.stringify(p.profile, null, 2),
                })
              }
              onDelete={() => del.mutate(p.id)}
            />
          ))}
        </div>
      </ScrollArea>

      <ProfileEditDialog
        editing={editing}
        creating={creating}
        onChange={setEditing}
        onClose={close}
        onSave={(d) => save.mutate(d)}
        saving={save.isPending}
      />
    </div>
  );
}
