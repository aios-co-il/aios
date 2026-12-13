import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { useSnapshotParam } from "./useSnapshotParam";

/** The hook's answer at this URL. */
function snapshotAt(url: string): boolean {
  function wrapper({ children }: { children: ReactNode }) {
    return <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>;
  }
  return renderHook(() => useSnapshotParam(), { wrapper }).result.current;
}

describe("useSnapshotParam", () => {
  it("is on only for ?snapshot=1", () => {
    expect(snapshotAt("/shared/table/t?snapshot=1")).toBe(true);
    expect(snapshotAt("/shared/table/t")).toBe(false);
    expect(snapshotAt("/shared/table/t?snapshot=true")).toBe(false);
  });
});
