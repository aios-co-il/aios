import { matchPipelineStatus } from "./pipelineStatus";
import {
  resolveResponseStatusKey,
  type LeadStatusLike,
} from "./responseStatus";

export type ClassifiedLeadStatus = {
  pipelineStatus: string | null;
  responseStatus: string | null;
};

/** Split a mixed CSV "סטטוס" value into pipeline stage vs secondary status. */
export function classifyLeadImportStatus(
  value: string | null | undefined,
  statuses: Array<LeadStatusLike> = [],
): ClassifiedLeadStatus {
  const pipelineStatus = matchPipelineStatus(value);
  const responseStatus = resolveResponseStatusKey(value, statuses);
  if (pipelineStatus && pipelineStatus !== "new") {
    return {
      pipelineStatus,
      responseStatus:
        responseStatus && responseStatus !== pipelineStatus
          ? responseStatus
          : null,
    };
  }
  if (responseStatus) {
    return {
      pipelineStatus: pipelineStatus === "new" ? "new" : null,
      responseStatus,
    };
  }
  if (pipelineStatus === "new") {
    return { pipelineStatus: "new", responseStatus: null };
  }
  return { pipelineStatus: null, responseStatus: null };
}
