import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { OrgCreatedResult } from "@/components/clients/CreateOrgForClientResult";
import { useCreateOrgForClientMutation } from "@/components/clients/useCreateOrgForClientMutation";
import {
  emptyCreateOrgSelection,
  groupShareableResources,
  selectionKey,
} from "@/components/clients/createOrgDialogHelpers";
import {
  countSelection,
  defaultSelectionFromResources,
  loadShareableResourcesForClient,
  type CreateOrgShareSelection,
  type ShareableResource,
  type ShareableResourceKind,
} from "@/lib/createOrgSharing";

export function useCreateOrgForClientDialog(input: {
  open: boolean;
  client: { id: string; name: string; tenant_id?: string } | null;
  onCreated?: (tenantId: string) => void;
}) {
  const { open, client, onCreated } = input;
  const [shareLlm, setShareLlm] = useState(false);
  const [cloneCarmen, setCloneCarmen] = useState(true);
  const [copyClientDetails, setCopyClientDetails] = useState(true);
  const [selection, setSelection] = useState<CreateOrgShareSelection>(
    emptyCreateOrgSelection(),
  );
  const [result, setResult] = useState<OrgCreatedResult | null>(null);

  const { data: resources = [], isLoading: resourcesLoading } = useQuery({
    queryKey: ["create-org-resources", client?.id, client?.tenant_id],
    enabled: open && !!client?.id && !!client?.tenant_id,
    queryFn: async () => {
      if (!client?.id || !client?.tenant_id) {
        return [];
      }
      return loadShareableResourcesForClient(client.id, client.tenant_id);
    },
  });

  const { data: primaryContact } = useQuery({
    queryKey: ["primary-contact", client?.id],
    enabled: open && !!client?.id,
    queryFn: async () => {
      if (!client?.id) {
        return null;
      }
      const { data } = await supabase
        .from("client_contacts")
        .select("contact_name, email, phone")
        .eq("client_id", client.id)
        .eq("is_primary", true)
        .maybeSingle();
      return data;
    },
  });

  useEffect(() => {
    if (!open) {
      setResult(null);
      setShareLlm(false);
      setCloneCarmen(true);
      setCopyClientDetails(true);
      setSelection(emptyCreateOrgSelection());
    }
  }, [open]);

  useEffect(() => {
    if (open && resources.length > 0) {
      setSelection(defaultSelectionFromResources(resources));
    }
  }, [open, resources]);

  const groupedResources = useMemo(
    () => groupShareableResources(resources),
    [resources],
  );
  const selectedCount = countSelection(selection);

  function toggleResource(resource: ShareableResource, checked: boolean) {
    const key = selectionKey(resource.kind);
    setSelection((prev) => {
      const current = new Set(prev[key]);
      if (checked) {
        current.add(resource.id);
      } else {
        current.delete(resource.id);
      }
      return { ...prev, [key]: Array.from(current) };
    });
  }

  function toggleSection(kind: ShareableResourceKind, checked: boolean) {
    const key = selectionKey(kind);
    const ids = (groupedResources.get(kind) || []).map((r) => r.id);
    setSelection((prev) => ({ ...prev, [key]: checked ? ids : [] }));
  }

  const mutation = useCreateOrgForClientMutation({
    client,
    shareLlm,
    cloneCarmen,
    copyClientDetails,
    selection,
    onCreated,
    onSuccessResult: setResult,
  });

  const ownerLabel = primaryContact?.email
    ? `${primaryContact.contact_name || ""}  (${primaryContact.email})`
    : "לא נמצא אימייל לאיש קשר ראשי";

  return {
    result,
    resources,
    resourcesLoading,
    groupedResources,
    selectedCount,
    ownerLabel,
    selection,
    toggleResource,
    toggleSection,
    shareLlm,
    setShareLlm,
    cloneCarmen,
    setCloneCarmen,
    copyClientDetails,
    setCopyClientDetails,
    mutation,
  };
}
