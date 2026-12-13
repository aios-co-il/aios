import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GroupReplyLevelSelect } from "./GroupReplyLevelSelect";
import type { ClientGroupRow } from "./types";
import type { AccessDraft } from "./useAccessDraft";
import type { ConversationAccessQueries } from "./useConversationAccessQueries";

/** One client ↔ group link: client, Manus group, reply level, info boundary. */
export function ClientGroupRowEditor({
  row,
  idx,
  data,
  draft,
}: {
  row: ClientGroupRow;
  idx: number;
  data: ConversationAccessQueries;
  draft: AccessDraft;
}) {
  const { clients, manusGroups, manusGroupIdSet } = data;
  const { clientRows, setClientRows } = draft;

  return (
    <div className="grid gap-2 md:grid-cols-4 border rounded p-2">
      <Select
        value={row.client_id}
        onValueChange={(v) => {
          const next = [...clientRows];
          const cl = (clients || []).find((c) => c.id === v);
          const wg =
            cl?.whatsapp_group_id && manusGroupIdSet.has(cl.whatsapp_group_id)
              ? cl.whatsapp_group_id
              : row.whatsapp_group_id;
          next[idx] = {
            ...row,
            client_id: v,
            agency_id: cl?.agency_id || row.agency_id,
            whatsapp_group_id: wg,
          };
          setClientRows(next);
        }}
      >
        <SelectTrigger className="text-right">
          <SelectValue placeholder="לקוח" />
        </SelectTrigger>
        <SelectContent dir="rtl">
          {(clients || []).map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={row.whatsapp_group_id}
        onValueChange={(v) => {
          const next = [...clientRows];
          next[idx] = { ...row, whatsapp_group_id: v };
          setClientRows(next);
        }}
      >
        <SelectTrigger className="text-right">
          <SelectValue placeholder="קבוצה Manus" />
        </SelectTrigger>
        <SelectContent dir="rtl">
          {(manusGroups || []).map((g) => (
            <SelectItem key={g.id} value={g.id}>
              {g.group_name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <GroupReplyLevelSelect
        flags={row}
        onChange={(flags) => {
          const next = [...clientRows];
          next[idx] = { ...row, ...flags };
          setClientRows(next);
        }}
      />
      <Select
        value={row.info_boundary}
        onValueChange={(v: "external_only" | "full") => {
          const next = [...clientRows];
          next[idx] = { ...row, info_boundary: v };
          setClientRows(next);
        }}
      >
        <SelectTrigger className="text-right">
          <SelectValue />
        </SelectTrigger>
        <SelectContent dir="rtl">
          <SelectItem value="external_only">מידע חיצוני בלבד</SelectItem>
          <SelectItem value="full">מלא (מנהלים)</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
