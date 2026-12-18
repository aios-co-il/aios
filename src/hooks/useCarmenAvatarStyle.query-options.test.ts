import { describe, expect, it } from "vitest";
import { carmenCollaborationQueryOptions } from "@/lib/carmenSettingsQueryOptions";
import { carmenAvatarStyleQueryKey } from "./useCarmenAvatarStyle";

describe("useCarmenAvatarStyle query wiring", () => {
  it("uses collaboration refetch so org style changes propagate", () => {
    expect(carmenAvatarStyleQueryKey("t1")).toEqual([
      "carmen-avatar-style",
      "t1",
    ]);
    expect(carmenCollaborationQueryOptions().refetchInterval).toBe(60 * 1000);
  });
});
