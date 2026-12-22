import { describe, expect, it } from "vitest";
import { placeholderDataForTenantInQueryKey } from "./queryPlaceholderSameTenant";

describe("placeholderDataForTenantInQueryKey", () => {
  const t1Url =
    "https://signed.example/signed/t1/agent-avatars/campaigner/c.png";

  it("drops previous data when the prior query belonged to another tenant", () => {
    const placeholder = placeholderDataForTenantInQueryKey<string | null>("t2");
    expect(
      placeholder(t1Url, {
        queryKey: ["carmen-main-avatar-signed", "t1", "t1/agent-avatars/x.png"],
      } as unknown as Parameters<typeof placeholder>[1]),
    ).toBeUndefined();
  });

  it("keeps previous data for the same tenant during refetch", () => {
    const placeholder = placeholderDataForTenantInQueryKey<string | null>("t1");
    expect(
      placeholder(t1Url, {
        queryKey: ["carmen-main-avatar-signed", "t1", "t1/agent-avatars/x.png"],
      } as unknown as Parameters<typeof placeholder>[1]),
    ).toBe(t1Url);
  });
});
