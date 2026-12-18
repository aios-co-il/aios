import {
  useIntegrationSettings,
  usePageForms,
  useRoutingClients,
} from "./useMappingData";
import { useEditorState } from "./useEditorState";
import { useFacebookPages } from "./useFacebookPages";
import { useMappingEffects } from "./useMappingEffects";
import { useMappingMutations } from "./useMappingMutations";
import type {
  FacebookForm,
  FacebookFormMappingProps,
  SavedFormMapping,
} from "./types";

/** Everything the form mapping section shows and does. */
export function useFormMappingSection(props: FacebookFormMappingProps) {
  const { tenantId, integrationId } = props;
  const s = useEditorState();
  const clients = useRoutingClients(tenantId);
  const { credential, pagesQuery } = useFacebookPages(
    tenantId,
    props.accessToken,
    props.sharedFromIntegrationId,
    integrationId,
  );
  const pagesData = pagesQuery.data;
  // Merge the pages' own tokens with manually entered ones
  const effectivePageTokens = {
    ...(pagesData?.pageTokens || {}),
    ...s.pageTokens,
  };
  const formsQuery = usePageForms(
    tenantId,
    s.selectedPageId,
    credential,
    effectivePageTokens,
    s.manualPageToken,
  );
  const existingSettings = useIntegrationSettings(integrationId);
  useMappingEffects(s, existingSettings, formsQuery.data);

  const forms: Array<FacebookForm> = formsQuery.data?.forms || [];
  const selectedForm = forms.find((f) => f.id === s.selectedFormId);
  const mutations = useMappingMutations(
    tenantId,
    integrationId,
    existingSettings,
    s,
    selectedForm,
  );

  const existingFormMappings = (existingSettings?.form_mappings ||
    {}) as Record<string, SavedFormMapping>;
  const mappedFormIds = Object.keys(existingFormMappings);
  return {
    ...props,
    ...s,
    ...mutations,
    clients,
    credential,
    hasCredential: !!credential && pagesData?.noToken !== true,
    pagesQuery,
    pages: pagesData?.pages || [],
    tokenExpired: pagesData?.tokenExpired === true,
    effectivePageTokens,
    formsQuery,
    forms,
    selectedForm,
    existingSettings,
    existingFormMappings,
    mappedFormIds,
    hasMappedForms: mappedFormIds.length > 0,
    showFormEditor: s.isAddingNewForm || s.editingFormId,
    hasPageToken: s.selectedPageId && !!effectivePageTokens[s.selectedPageId],
  };
}

/** The section model the parts render from. */
export type FormMappingSection = ReturnType<typeof useFormMappingSection>;
