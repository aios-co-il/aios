/* eslint-disable @typescript-eslint/no-explicit-any -- client rows come untyped from several lists */
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { resolveClientChildTenantId } from "@/lib/clientContactTenant";
import type { NewContact } from "./types";

const EMPTY_CONTACT: NewContact = {
  contact_name: "",
  phone: "",
  email: "",
  role: "",
};

/** The client's extra contacts, the add/remove actions and the add form's state. */
export function useClientContacts(
  client: any,
  tenantId: string | null,
  open: boolean,
) {
  const { data: clientContacts, refetch: refetchContacts } = useQuery({
    queryKey: ["client-contacts", client.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_contacts")
        .select("*")
        .eq("client_id", client.id)
        .order("created_at");
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!client.id && open,
  });

  const addContactMutation = useMutation({
    mutationFn: async (contact: NewContact) => {
      const contactTenantId = resolveClientChildTenantId(client, tenantId);
      const { error } = await supabase.from("client_contacts").insert({
        client_id: client.id,
        tenant_id: contactTenantId,
        contact_name: contact.contact_name,
        phone: contact.phone || null,
        email: contact.email || null,
        role: contact.role || null,
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("איש קשר נוסף בהצלחה");
      refetchContacts();
    },
    onError: (error: Error) =>
      toast.error(
        error.message
          ? `שגיאה בהוספת איש קשר: ${error.message}`
          : "שגיאה בהוספת איש קשר",
      ),
  });

  const deleteContactMutation = useMutation({
    mutationFn: async (contactId: string) => {
      const { error } = await supabase
        .from("client_contacts")
        .delete()
        .eq("id", contactId);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("איש קשר הוסר");
      refetchContacts();
    },
    onError: () => toast.error("שגיאה בהסרת איש קשר"),
  });

  const [newContact, setNewContact] = useState<NewContact>({
    ...EMPTY_CONTACT,
  });
  const [showAddContact, setShowAddContact] = useState(false);

  /** Adds the typed contact, or asks for its name. */
  function handleAddContact() {
    if (!newContact.contact_name.trim()) {
      toast.error("שם איש קשר נדרש");
      return;
    }
    addContactMutation.mutate(newContact);
    setNewContact({ ...EMPTY_CONTACT });
    setShowAddContact(false);
  }

  return {
    clientContacts,
    addContactMutation,
    deleteContactMutation,
    newContact,
    setNewContact,
    showAddContact,
    setShowAddContact,
    handleAddContact,
  };
}

export type ClientContactsState = ReturnType<typeof useClientContacts>;
