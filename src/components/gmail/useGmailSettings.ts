import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { GmailCategoryRule, MessageCategoryMap } from "./gmailTypes";

/**
 * The user's Gmail connection and inbox settings: categories, blocked
 * senders, allowed labels, subject rules and saved message categories.
 */
export function useGmailSettings(
  tenantId: string | null | undefined,
  userId: string | null | undefined,
) {
  const { data: connectionStatus } = useQuery({
    queryKey: ["gmail-status", userId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("gmail-auth", {
        body: { action: "status" },
      });
      if (error) {
        throw error;
      }
      return data as { connected: boolean; google_email: string | null };
    },
    enabled: !!userId,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["gmail-categories", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data, error } = await supabase
            .from("gmail_categories")
            .select("*")
            .eq("tenant_id", tenantId)
            .order("sort_order");
          if (error) {
            throw error;
          }
          return data;
        }
      : skipToken,
  });

  const { data: blockedSenders = [] } = useQuery({
    queryKey: ["gmail-blocked-senders", userId],
    queryFn: userId
      ? async () => {
          const { data, error } = await supabase
            .from("gmail_blocked_senders")
            .select("email_address")
            .eq("user_id", userId);
          if (error) {
            throw error;
          }
          return data.map((b) => b.email_address.toLowerCase());
        }
      : skipToken,
  });

  // Dedicated query key to avoid cache collision with GmailSettings
  const { data: allowedLabels = [], isSuccess: allowedLabelsLoaded } = useQuery(
    {
      queryKey: ["gmail-allowed-label-ids", userId],
      queryFn: userId
        ? async () => {
            const { data, error } = await supabase
              .from("gmail_allowed_labels")
              .select("label_id")
              .eq("user_id", userId);
            if (error) {
              throw error;
            }
            return data.map((l) => String(l.label_id)).filter(Boolean);
          }
        : skipToken,
    },
  );

  const { data: categoryRules = [] } = useQuery({
    queryKey: ["gmail-category-rules", userId],
    queryFn: userId
      ? async () => {
          const { data, error } = await supabase
            .from("gmail_category_rules")
            .select("subject_pattern, category_id")
            .eq("user_id", userId);
          if (error) {
            throw error;
          }
          return data as Array<GmailCategoryRule>;
        }
      : skipToken,
  });

  const { data: savedCategories = {} } = useQuery({
    queryKey: ["gmail-message-categories", userId],
    queryFn: userId
      ? async () => {
          const { data, error } = await supabase
            .from("gmail_message_categories")
            .select("message_id, category_id")
            .eq("user_id", userId);
          if (error) {
            throw error;
          }
          const map: MessageCategoryMap = {};
          data.forEach((d) => {
            if (!map[d.message_id]) {
              map[d.message_id] = [];
            }
            map[d.message_id].push(d.category_id);
          });
          return map;
        }
      : skipToken,
  });

  return {
    connectionStatus,
    categories,
    blockedSenders,
    allowedLabels,
    allowedLabelsLoaded,
    categoryRules,
    savedCategories,
  };
}
