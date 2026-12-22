/** Who the summary can go to: the client's details, the tenant's groups and the user's Gmail. */
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchGmailConnection } from "@/lib/gmailConnection";

type Prefill = {
  setDirectPhone: (phone: string) => void;
  setEmailAddress: (email: string) => void;
  setSelectedGroupId: (groupId: string) => void;
  setEmailSender: (sender: "aios" | "gmail") => void;
};

/** Loads the targets while the dialog is open and prefills the form from them. */
export function useShareTargets(
  clientId: string | null,
  tenantId: string,
  open: boolean,
  prefill: Prefill,
) {
  const { data: client } = useQuery({
    queryKey: ["client-for-summary-share", clientId],
    queryFn: async () => {
      if (!clientId) {
        return null;
      }
      const { data } = await supabase
        .from("clients")
        .select("id, name, phone, email, whatsapp_group_id")
        .eq("id", clientId)
        .single();
      return data;
    },
    enabled: !!clientId && open,
  });

  const { data: groups } = useQuery({
    queryKey: ["whatsapp-groups-for-summary", tenantId],
    queryFn: async () => {
      const { data } = await supabase
        .from("whatsapp_groups")
        .select("id, group_name, group_chat_id")
        .eq("tenant_id", tenantId)
        .eq("is_blocked", false)
        .order("group_name");
      return data || [];
    },
    enabled: open,
  });

  const { data: gmailToken } = useQuery({
    queryKey: ["gmail-token-check"],
    queryFn: fetchGmailConnection,
    enabled: open,
  });

  useEffect(() => {
    if (client) {
      if (client.phone) {
        prefill.setDirectPhone(client.phone);
      }
      if (client.email) {
        prefill.setEmailAddress(client.email);
      }
      if (client.whatsapp_group_id) {
        prefill.setSelectedGroupId(client.whatsapp_group_id);
      }
    }
  }, [client]);

  useEffect(() => {
    if (gmailToken?.google_email) {
      prefill.setEmailSender("gmail");
    } else {
      prefill.setEmailSender("aios");
    }
  }, [gmailToken]);

  return { client, groups, gmailToken };
}
