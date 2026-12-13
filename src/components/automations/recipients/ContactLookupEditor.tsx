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
import { useRecipientContacts } from "./useRecipientContacts";

interface ContactLookupEditorProps {
  tenantId: string | undefined;
  value: Extract<Recipient, { type: "contact_lookup" }>;
  onChange: (next: Recipient) => void;
}

/** Picks a lead or client of the tenant, searchable by name or phone. */
export function ContactLookupEditor({
  tenantId,
  value,
  onChange,
}: ContactLookupEditorProps) {
  const [search, setSearch] = useState("");
  const { data: contacts } = useRecipientContacts(tenantId, value.entity);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return contacts || [];
    }
    return (contacts || []).filter(
      (c) => c.name?.toLowerCase().includes(q) || c.phone?.includes(q),
    );
  }, [contacts, search]);

  return (
    <div className="space-y-2">
      <Select
        value={value.entity}
        onValueChange={(v) =>
          onChange({ ...value, entity: v as "lead" | "client", id: "" })
        }
      >
        <SelectTrigger className="text-right h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="lead">ליד</SelectItem>
          <SelectItem value="client">לקוח</SelectItem>
        </SelectContent>
      </Select>
      <Select
        value={value.id}
        onValueChange={(v) => onChange({ ...value, id: v })}
      >
        <SelectTrigger className="text-right h-9">
          <SelectValue
            placeholder={value.entity === "lead" ? "בחר ליד..." : "בחר לקוח..."}
          />
        </SelectTrigger>
        <SelectContent>
          <SearchHeader
            value={search}
            onChange={setSearch}
            placeholder="חפש לפי שם או טלפון..."
          />
          {filtered.length === 0 ? (
            <NoMatches text="לא נמצאו תוצאות" />
          ) : (
            filtered.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name} · {c.phone}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
