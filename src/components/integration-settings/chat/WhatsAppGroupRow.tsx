import { CheckCircle2, Copy, Link2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { copyToClipboard } from "@/lib/copyToClipboard";
import type { WhatsAppGroup } from "./useWhatsAppGroups";

/** The saved invite link as a copy button, or a note that there is none. */
function InviteLink({ link }: { link: string | null }) {
  if (!link) {
    return (
      <p className="text-xs text-muted-foreground mt-1">אין קישור הזמנה שמור</p>
    );
  }
  return (
    <button
      type="button"
      className="mt-1 flex items-center gap-1 text-xs text-primary hover:underline truncate max-w-full"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void copyToClipboard(link, "קישור הקבוצה הועתק");
      }}
    >
      <Link2 className="h-3 w-3 shrink-0" />
      <span className="truncate" dir="ltr">
        {link}
      </span>
      <Copy className="h-3 w-3 shrink-0" />
    </button>
  );
}

/** One group: show-in-chat checkbox, status, agency, description and invite link. */
export function WhatsAppGroupRow({
  group,
  disabled,
  onToggle,
}: {
  group: WhatsAppGroup;
  disabled: boolean;
  onToggle: (groupId: string, isBlocked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors">
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <Checkbox
          id={`group-${group.id}`}
          checked={!group.is_blocked}
          onCheckedChange={(checked) => onToggle(group.id, !checked)}
          disabled={disabled}
        />
        <label
          htmlFor={`group-${group.id}`}
          className="flex-1 min-w-0 cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <span className="font-medium truncate">{group.group_name}</span>
            {!group.is_blocked ? (
              <Badge
                variant="default"
                className="bg-green-500/10 text-green-600 flex-shrink-0"
              >
                <CheckCircle2 className="h-3 w-3 ml-1" />
                פעיל
              </Badge>
            ) : (
              <Badge
                variant="secondary"
                className="bg-red-500/10 text-red-600 flex-shrink-0"
              >
                <XCircle className="h-3 w-3 ml-1" />
                חסום
              </Badge>
            )}
          </div>
          {group.agencies?.name && (
            <p className="text-sm text-muted-foreground truncate">
              {group.agencies.name}
            </p>
          )}
          {group.description && (
            <p className="text-xs text-muted-foreground truncate mt-1">
              {group.description}
            </p>
          )}
          <InviteLink link={group.invite_link} />
        </label>
      </div>
    </div>
  );
}
