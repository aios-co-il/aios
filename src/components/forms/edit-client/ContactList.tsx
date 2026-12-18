/* eslint-disable @typescript-eslint/no-explicit-any -- rows come untyped from several lists */
import { Trash2 } from "lucide-react";
import type { ClientContactsState } from "./useClientContacts";

/** The client's extra contacts, each with a remove button. */
export function ContactList({ c }: { c: ClientContactsState }) {
  const { clientContacts, deleteContactMutation } = c;
  return (
    <div className="space-y-2">
      {(clientContacts ?? []).map((contact: any) => (
        <div
          key={contact.id}
          className="flex items-center gap-2 p-2 rounded-md bg-muted/50 text-sm"
        >
          <div className="flex-1 grid grid-cols-4 gap-2">
            <span className="font-medium">{contact.contact_name}</span>
            <span className="text-muted-foreground">{contact.role || "—"}</span>
            <span className="text-muted-foreground">
              {contact.phone || "—"}
            </span>
            <span className="text-muted-foreground">
              {contact.email || "—"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => deleteContactMutation.mutate(contact.id)}
            className="hover:bg-destructive/20 rounded-full p-1"
          >
            <Trash2 className="h-3 w-3 text-destructive" />
          </button>
        </div>
      ))}
    </div>
  );
}
