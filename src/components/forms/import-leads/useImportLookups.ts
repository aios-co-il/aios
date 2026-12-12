import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BASE_SYSTEM_FIELDS } from "./types";

/**
 * What the import maps onto, all read for the tenant while the dialog is
 * open: field labels, statuses, tags, agencies, and the sales people of the
 * chosen agency.
 */
export function useImportLookups(
  tenantId: string | null | undefined,
  open: boolean,
  defaultAgencyId: string,
) {
  // Fetch custom fields configuration
  const { data: customFields = [] } = useQuery({
    queryKey: ["custom-fields", tenantId, "lead"],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("custom_fields")
        .select("field_key, field_label, is_required, is_visible")
        .eq("tenant_id", tenantId)
        .eq("entity_type", "lead");
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId && open,
  });

  // Fetch existing lead statuses
  const { data: existingStatuses = [] } = useQuery({
    queryKey: ["lead-statuses", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("lead_statuses")
        .select("id, status_key, label, color")
        .eq("tenant_id", tenantId);
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId && open,
  });

  // Fetch existing chat tags
  const { data: existingTags = [] } = useQuery({
    queryKey: ["chat-tags", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("chat_tags")
        .select("id, name, color")
        .eq("tenant_id", tenantId);
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId && open,
  });

  // Build dynamic system fields based on custom_fields
  const systemFields = useMemo(() => {
    return BASE_SYSTEM_FIELDS.map((field) => {
      const customField = customFields.find((cf) => cf.field_key === field.key);
      return {
        ...field,
        // Use custom label if defined, otherwise fall back to base label
        label: customField?.field_label || field.label,
        required: customField?.is_required ?? false,
        visible: customField?.is_visible ?? true,
      };
    }).filter((f) => f.visible);
  }, [customFields]);

  // Fetch agencies
  const { data: agencies = [] } = useQuery({
    queryKey: ["agencies", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("agencies")
        .select("id, name")
        .eq("tenant_id", tenantId)
        .order("name");
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId && open,
  });

  // Fetch sales people based on selected agency
  const { data: salesPeople = [] } = useQuery({
    queryKey: ["sales_people", defaultAgencyId],
    queryFn: async () => {
      if (!defaultAgencyId) {
        return [];
      }
      const { data, error } = await supabase
        .from("sales_people")
        .select("id, full_name")
        .eq("agency_id", defaultAgencyId)
        .eq("active", true)
        .order("full_name");
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!defaultAgencyId && open,
  });

  return {
    existingStatuses,
    existingTags,
    systemFields,
    agencies,
    salesPeople,
  };
}
