import { describe, expect, it } from "vitest";
import { carmenCollaborationQueryOptions } from "@/lib/carmenSettingsQueryOptions";
import { carmenMinimePackQueryKey } from "./useCarmenMinimePack";

describe("useCarmenMinimePack query wiring", () => {
  it("uses the shared collaboration refetch policy and tenant-scoped key", () => {
    expect(carmenMinimePackQueryKey("tenant-1")).toEqual([
      "carmen-minime-pack",
      "tenant-1",
    ]);
    expect(carmenCollaborationQueryOptions().refetchOnMount).toBe(true);
  });
});
