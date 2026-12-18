import { useMemo, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NoMatches, SearchHeader } from "../recipients/SearchHeader";
import type { EmailRecipient } from "./emailRecipientTypes";
import { useEmailRecipientContacts } from "./useEmailRecipientContacts";

type ContactLookup = Extract<EmailRecipient, { type: "contact_lookup" }>;

/** Picks a lead or client of the tenant that has an email, with a search box. */
export function EmailContactLookupEditor({
  tenantId,
  value,
  onChange,
}: {
  tenantId: string | undefined;
  value: ContactLookup;
  onChange: (next: EmailRecipient) => void;
}) {
  const [search, setSearch] = useState("");
  const { data: contacts } = useEmailRecipientContacts(tenantId, value.entity);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return contacts || [];
    }
    return (contacts || []).filter(
      (c) =>
        c.name?.toLowerCase().includes(q) || c.email?.toLowerCase().includes(q),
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
            placeholder="חפש לפי שם או אימייל..."
          />
          {filtered.length === 0 ? (
            <NoMatches text="לא נמצאו אנשי קשר עם אימייל" />
          ) : (
            filtered.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name} · {c.email}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
