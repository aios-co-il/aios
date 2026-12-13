// A flow's "change status" step can start the lead_status_changed automations
// for the lead it changed (AIO-611). Only the app fired that trigger before, so
// a status a flow set never reached the automations waiting for it.
// The code lives in status-fanout/ by topic; this file keeps the import path.
export {
  firesStatusTriggers,
  leadStatusChange,
  stepDateColumns,
  type LeadStatusChange,
  type LeadStatuses,
  type StatusStepConfig,
} from "./status-fanout/step-change.ts";
export { automationLoopKey } from "./status-fanout/loop-key.ts";
export {
  leadStatusChangedRequest,
  type FanoutContext,
} from "./status-fanout/request.ts";
export { fanoutResult, type FanoutResult } from "./status-fanout/result.ts";
export { fireLeadStatusChanged } from "./status-fanout/fire.ts";
