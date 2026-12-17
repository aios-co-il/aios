import { describe, expect, it } from "vitest";
import { carmenCollaborationQueryOptions } from "@/lib/carmenSettingsQueryOptions";
import { carmenSkinsOptionsQueryKey } from "@/lib/carmenVisibleSkins";

describe("useCarmenSkins query wiring", () => {
  it("keys skins options by effective style so persona character drops pack art", () => {
    expect(carmenSkinsOptionsQueryKey("t1", "character", null, "{}")).toEqual([
      "carmen-skins-options",
      "t1",
      "character",
      null,
      "{}",
    ]);
    expect(carmenSkinsOptionsQueryKey("t1", "minime", "lilo", "{}")[3]).toBe(
      "lilo",
    );
    expect(carmenCollaborationQueryOptions().refetchInterval).toBe(60 * 1000);
    expect(carmenCollaborationQueryOptions().refetchIntervalInBackground).toBe(
      false,
    );
  });
});
