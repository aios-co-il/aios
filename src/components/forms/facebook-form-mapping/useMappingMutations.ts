import type { StoredFacebookSettings } from "./formMappings";
import type { JsonColumnObject } from "@/lib/jsonFields";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { FacebookForm } from "./types";
import type { EditorState } from "./useEditorState";

/** Writes the integration's settings JSON. */
async function writeSettings(
  integrationId: string,
  settings: JsonColumnObject,
) {
  const { error } = await supabase
    .from("tenant_integrations")
    .update({ settings, updated_at: new Date().toISOString() })
    .eq("id", integrationId);
  if (error) {
    throw error;
  }
}

/** Subscribes the page to the leadgen webhook; a failure only warns. */
async function subscribePage(integrationId: string, pageId: string) {
  const { error: subscribeError } = await supabase.functions.invoke(
    "facebook-auth",
    {
      body: {
        action: "subscribe_page",
        integration_id: integrationId,
        page_id: pageId,
      },
    },
  );
  if (subscribeError) {
    console.error("Error subscribing page to webhook:", subscribeError);
    // Don't throw - mapping was saved successfully, just log the webhook issue
    toast.warning("המיפוי נשמר, אך ייתכן שיש בעיה ברישום לקבלת לידים אוטומטית");
  }
}

/** Saving the open form's mapping and removing a saved one. */
export function useMappingMutations(
  tenantId: string,
  integrationId: string | null,
  existingSettings: StoredFacebookSettings | null | undefined,
  s: EditorState,
  selectedForm: FacebookForm | undefined,
) {
  const queryClient = useQueryClient();

  /** Refreshes the settings readers after a write. */
  function refreshSettings() {
    queryClient.invalidateQueries({
      queryKey: ["facebook-integration-settings", tenantId],
    });
    queryClient.invalidateQueries({
      queryKey: ["facebook-lead-ads-integration", tenantId],
    });
  }

  const saveMappingsMutation = useMutation({
    mutationFn: async () => {
      if (!integrationId || !s.selectedFormId) {
        throw new Error("חסרים פרטי אינטגרציה או טופס");
      }
      const currentSettings = existingSettings || {};
      const formMappings = currentSettings.form_mappings || {};
      const ids = s.selectedSalesPersonIds;
      formMappings[s.selectedFormId] = {
        field_mappings: s.fieldMappings,
        agency_id: s.selectedAgency || null,
        client_id: s.selectedClient === "none" ? null : s.selectedClient,
        create_crm_lead: s.createCrmLead,
        sales_person_id: ids.length > 0 ? ids[0] : null, // legacy compat
        sales_person_ids: ids.length > 0 ? ids : null,
        tag_id: s.selectedTag || null,
        form_name: selectedForm?.name || `טופס ${s.selectedFormId}`,
        page_id: s.selectedPageId,
      };
      await writeSettings(integrationId, {
        ...currentSettings,
        form_mappings: formMappings,
        page_id: s.selectedPageId,
      });
      if (s.selectedPageId) {
        await subscribePage(integrationId, s.selectedPageId);
      }
    },
    onSuccess: () => {
      toast.success("מיפוי השדות נשמר והעמוד נרשם לקבלת לידים");
      s.finishSaving();
      refreshSettings();
    },
    onError: (error) => {
      toast.error("שגיאה בשמירת המיפוי: " + (error as Error).message);
    },
  });

  const deleteFormMutation = useMutation({
    mutationFn: async (formIdToDelete: string) => {
      if (!integrationId) {
        throw new Error("חסר מזהה אינטגרציה");
      }
      const currentSettings = existingSettings || {};
      const formMappings = { ...(currentSettings.form_mappings || {}) };
      delete formMappings[formIdToDelete];
      await writeSettings(integrationId, {
        ...currentSettings,
        form_mappings: formMappings,
      });
    },
    onSuccess: () => {
      toast.success("הטופס הוסר בהצלחה");
      refreshSettings();
    },
    onError: (error) => {
      toast.error("שגיאה בהסרת הטופס: " + (error as Error).message);
    },
  });

  return { saveMappingsMutation, deleteFormMutation };
}
