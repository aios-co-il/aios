import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ClientContactsState } from "./useClientContacts";

/** The inline form for one more contact. */
export function AddContactForm({ c }: { c: ClientContactsState }) {
  const {
    newContact,
    setNewContact,
    setShowAddContact,
    handleAddContact,
    addContactMutation,
  } = c;
  return (
    <div className="space-y-2 p-3 rounded-lg border bg-muted/30">
      <div className="grid grid-cols-2 gap-2">
        <Input
          placeholder="שם *"
          value={newContact.contact_name}
          onChange={(e) =>
            setNewContact((prev) => ({
              ...prev,
              contact_name: e.target.value,
            }))
          }
        />
        <Input
          placeholder="תפקיד"
          value={newContact.role}
          onChange={(e) =>
            setNewContact((prev) => ({
              ...prev,
              role: e.target.value,
            }))
          }
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Input
          placeholder="טלפון"
          value={newContact.phone}
          onChange={(e) =>
            setNewContact((prev) => ({
              ...prev,
              phone: e.target.value,
            }))
          }
        />
        <Input
          placeholder="אימייל"
          type="email"
          value={newContact.email}
          onChange={(e) =>
            setNewContact((prev) => ({
              ...prev,
              email: e.target.value,
            }))
          }
        />
      </div>
      <div className="flex gap-2 justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setShowAddContact(false)}
        >
          ביטול
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={handleAddContact}
          disabled={addContactMutation.isPending}
        >
          {addContactMutation.isPending ? "מוסיף..." : "הוסף"}
        </Button>
      </div>
    </div>
  );
}
