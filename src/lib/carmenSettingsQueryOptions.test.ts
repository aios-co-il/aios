import { describe, expect, it } from "vitest";
import {
  CARMEN_SETTINGS_REFETCH_MS,
  carmenCollaborationQueryOptions,
} from "./carmenSettingsQueryOptions";

describe("carmenCollaborationQueryOptions", () => {
  it("refetches on mount every minute while the tab is visible", () => {
    expect(carmenCollaborationQueryOptions()).toEqual({
      refetchInterval: CARMEN_SETTINGS_REFETCH_MS,
      refetchIntervalInBackground: false,
      refetchOnMount: true,
    });
    expect(CARMEN_SETTINGS_REFETCH_MS).toBe(60 * 1000);
  });
});
