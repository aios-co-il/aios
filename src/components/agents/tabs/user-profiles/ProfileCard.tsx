import type { Tables } from "@/integrations/supabase/types";
import { formatDistanceToNow } from "date-fns";
import { he } from "date-fns/locale";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/** One profile: name or phone, last interaction, and a delete button. */
export function ProfileCard({
  p,
  onOpen,
  onDelete,
}: {
  p: Tables<"agent_user_profiles">;
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="p-3 hover:bg-muted/30 cursor-pointer" onClick={onOpen}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium truncate">
              {p.display_name || p.contact_phone}
            </span>
            <span className="text-xs text-muted-foreground" dir="ltr">
              {p.contact_phone}
            </span>
          </div>
          {p.last_interaction_at && (
            <p className="text-xs text-muted-foreground mt-1">
              אחרון:{" "}
              {formatDistanceToNow(new Date(p.last_interaction_at), {
                addSuffix: true,
                locale: he,
              })}
            </p>
          )}
        </div>
        <Button
          size="icon"
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation();
            if (confirm("למחוק?")) {
              onDelete();
            }
          }}
        >
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </div>
    </Card>
  );
}
