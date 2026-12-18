import { useMemo, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Recipient } from "./recipientTypes";
import { NoMatches, SearchHeader } from "./SearchHeader";
import { useRecipientGroups } from "./useRecipientGroups";

interface GroupLookupEditorProps {
  tenantId: string | undefined;
  value: Extract<Recipient, { type: "group_lookup" }>;
  onChange: (next: Recipient) => void;
}

/** Picks one of the tenant's WhatsApp groups, searchable by name. */
export function GroupLookupEditor({
  tenantId,
  value,
  onChange,
}: GroupLookupEditorProps) {
  const [search, setSearch] = useState("");
  const { data: groups } = useRecipientGroups(tenantId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return groups || [];
    }
    return (groups || []).filter((g) =>
      g.group_name?.toLowerCase().includes(q),
    );
  }, [groups, search]);

  return (
    <Select
      value={value.group_id}
      onValueChange={(v) => onChange({ ...value, group_id: v })}
    >
      <SelectTrigger className="text-right h-9">
        <SelectValue placeholder="בחר קבוצה..." />
      </SelectTrigger>
      <SelectContent>
        <SearchHeader
          value={search}
          onChange={setSearch}
          placeholder="חפש קבוצה..."
        />
        {filtered.length === 0 ? (
          <NoMatches text="לא נמצאו קבוצות" />
        ) : (
          filtered.map((g) => (
            <SelectItem key={g.id} value={g.group_chat_id}>
              {g.group_name}
            </SelectItem>
          ))
        )}
      </SelectContent>
    </Select>
  );
}
