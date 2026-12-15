/**
 * Shared lead source / campaign / secondary-status helpers.
 *
 * `campaign_name` and `source` are separate fields. מקור הליד is the channel
 * (FB / website / …); שם הקמפיין is the campaign string. A mixed CSV
 * "סטטוס" column can contain both pipeline stages (נקבעה פגישה) and
 * secondary statuses (אין מענה) — classify per row, don't dump everything
 * into one column.
 */

// The source mapping lives with its SQL twin; the lead forms import it here.
export { inferLeadSource } from "../../supabase/functions/_shared/lead-source/source-key.ts";
export {
  LEAD_SOURCE_LABELS,
  LEAD_SOURCE_SELECT_OPTIONS,
  leadSourceDisplay,
  leadSourceSelectOptions,
  type LeadSourceLike,
} from "./leadFields/leadSource";
export {
  leadArrivalSourceChanged,
  leadCreatedAtWasBumped,
  leadFirstSourceDisplay,
  leadOriginTagNames,
  leadSourceFieldLabel,
} from "./leadFields/leadSourceHistory";
export {
  looksLikePipelineStatusLabel,
  looksLikeResponseStatusLabel,
} from "./leadFields/pipelineStatus";
export {
  findLeadStatus,
  resolveResponseStatusKey,
  responseStatusSelectValue,
  unmatchedResponseStatusValue,
  type LeadStatusLike,
} from "./leadFields/responseStatus";
export {
  classifyLeadImportStatus,
  type ClassifiedLeadStatus,
} from "./leadFields/classifyLeadImportStatus";
export {
  LEAD_IMPORT_HEADER_MAP,
  autoDetectLeadImportField,
} from "./leadFields/leadImportHeaders";
