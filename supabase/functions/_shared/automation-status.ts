// The automation status helpers now live in automation-status/ by topic;
// import from the topic file. This module re-exports them only for importers
// that open pull requests also change (AddAutomationForm, EditAutomationDialog,
// EditLeadDialog, TestAutomationDialog, Leads.tsx); it goes once those move.
export {
  AUTOMATION_STATUS_KINDS,
  type AutomationStatusKind,
  CLIENT_STATUS_OPTIONS,
  decodeStatusSelection,
  encodeStatusSelection,
  isAutomationStatusKind,
  ONBOARDING_STATUS_OPTIONS,
  resolveStoredStatusSelection,
  STATUS_CHANGE_TRIGGERS,
  type StatusStageScope,
  TASK_STATUS_OPTIONS,
} from "./automation-status/selection.ts";
export {
  impliedStatusKind,
  readTriggerTypes,
  scopesForTriggers,
  triggerScope,
} from "./automation-status/triggers.ts";
export {
  encodeStoredTriggerFilters,
  readStatusFilters,
  type StatusFilter,
  statusFilterMatches,
  statusFiltersMatch,
} from "./automation-status/filters.ts";
export {
  applyStatusActionFields,
  applyTriggerStatusCondition,
  applyTriggerStatusFilters,
  encodeStoredActionStatus,
  encodeStoredTriggerStatus,
} from "./automation-status/stored.ts";
export {
  buildLeadStatusChangedData,
  leadStatusUpdateColumns,
  resolveStatusRecordId,
  statusUpdateTable,
} from "./automation-status/records.ts";
