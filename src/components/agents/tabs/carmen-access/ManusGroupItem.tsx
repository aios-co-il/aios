import type { ManusGroupRow } from "@/lib/carmenAccessAutomation";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  accessFlagsFor,
  DEFAULT_GROUP_REPLY_LEVEL,
} from "../../../../../supabase/functions/_shared/carmen/group-reply-level.ts";
import type { AccessDraft } from "./useAccessDraft";
import type { ConversationAccessQueries } from "./useConversationAccessQueries";

/** One Manus group: its approval checkbox and, once approved, its client and agency. */
export function ManusGroupItem({
  group: g,
  data,
  draft,
}: {
  group: ManusGroupRow;
  data: ConversationAccessQueries;
  draft: AccessDraft;
}) {
  const { clients, agencies } = data;
  const { openMemberGroups, groupIds, clientRows, setGroupIds } = draft;
  const allowed = openMemberGroups || groupIds.includes(g.id);
  const link = clientRows.find((row) => row.whatsapp_group_id === g.id);

  function toggleGroup(id: string) {
    if (openMemberGroups) {
      return;
    }
    setGroupIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  return (
    <div className="py-1.5 px-1 space-y-1" dir="rtl">
      <div className="flex w-full items-center gap-2">
        <Checkbox
          className="shrink-0"
          checked={allowed}
          disabled={openMemberGroups}
          onCheckedChange={() => toggleGroup(g.id)}
        />
        <span className="min-w-0 flex-1 text-sm text-right truncate">
          {g.group_name}
        </span>
        {allowed && (
          <Badge variant="outline" className="text-[10px] shrink-0">
            מורשה להגיב
          </Badge>
        )}
      </div>
      {allowed && (
        <div className="grid grid-cols-2 gap-2 pr-6">
          <Select
            value={link?.client_id || undefined}
            onValueChange={(value) => {
              const client = (clients || []).find(
                (row: { id: string; agency_id?: string | null }) =>
                  row.id === value,
              );
              assignGroupLink(draft, g.id, {
                client_id: value,
                agency_id: client?.agency_id || link?.agency_id || "",
              });
            }}
          >
            <SelectTrigger className="h-8 text-right">
              <SelectValue placeholder="לקוח" />
            </SelectTrigger>
            <SelectContent dir="rtl">
              {(clients || []).map((client: { id: string; name: string }) => (
                <SelectItem key={client.id} value={client.id}>
                  {client.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={link?.agency_id || undefined}
            onValueChange={(value) =>
              assignGroupLink(draft, g.id, { agency_id: value })
            }
          >
            <SelectTrigger className="h-8 text-right">
              <SelectValue placeholder="סוכנות" />
            </SelectTrigger>
            <SelectContent dir="rtl">
              {(agencies || []).map((agency: { id: string; name: string }) => (
                <SelectItem key={agency.id} value={agency.id}>
                  {agency.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}

/** Sets the group's client or agency, adding a default-level link if none exists. */
function assignGroupLink(
  draft: AccessDraft,
  groupId: string,
  patch: { client_id?: string; agency_id?: string },
) {
  draft.setClientRows((prev) => {
    const idx = prev.findIndex((row) => row.whatsapp_group_id === groupId);
    if (idx < 0) {
      return [
        ...prev,
        {
          client_id: patch.client_id || "",
          agency_id: patch.agency_id || "",
          whatsapp_group_id: groupId,
          ...accessFlagsFor(DEFAULT_GROUP_REPLY_LEVEL),
          info_boundary: "external_only",
        },
      ];
    }
    const next = [...prev];
    next[idx] = { ...next[idx], ...patch };
    return next;
  });
}
