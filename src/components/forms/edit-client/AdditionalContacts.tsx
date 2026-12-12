import { Plus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormLabel } from "@/components/ui/form";
import { AddContactForm } from "./AddContactForm";
import { ContactList } from "./ContactList";
import type { ClientContactsState } from "./useClientContacts";

/** The additional contacts section of the details form. */
export function AdditionalContacts({ c }: { c: ClientContactsState }) {
  const { clientContacts, showAddContact, setShowAddContact } = c;
  return (
    <div className="space-y-3 pt-3 border-t">
      <div className="flex items-center justify-between">
        <FormLabel className="flex items-center gap-2">
          <Users className="h-4 w-4" />
          אנשי קשר נוספים
          {clientContacts && clientContacts.length > 0 && (
            <Badge variant="secondary" className="h-5 px-1.5 text-xs">
              {clientContacts.length}
            </Badge>
          )}
        </FormLabel>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowAddContact(!showAddContact)}
        >
          <Plus className="h-3 w-3 ml-1" />
          הוסף איש קשר
        </Button>
      </div>

      {showAddContact && <AddContactForm c={c} />}

      {clientContacts && clientContacts.length > 0 && <ContactList c={c} />}
    </div>
  );
}
