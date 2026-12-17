import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { useClientForm } from "./useClientForm";

vi.mock("@/hooks/useClientAdLinks", () => ({
  useClientAdLinks: () => ({ loaded: true, links: {} }),
}));

describe("useClientForm timeline validation", () => {
  const storedClient = {
    id: "c1",
    name: "לקוח",
    agency_id: "ag1",
    status: "active",
    start_date: "2026-03-01",
    end_date: "2026-02-01",
  };

  it("skips timeline validation for a name-only edit", async () => {
    const { wrapper } = createTestQueryHarness();
    const { result } = renderHook(() => useClientForm(storedClient), {
      wrapper,
    });

    result.current.form.setValue("name", "שם מעודכן", {
      shouldDirty: true,
      shouldValidate: true,
    });

    await waitFor(() => {
      expect(result.current.form.formState.isValid).toBe(true);
    });
  });

  it("validates timeline range after a date field is edited", async () => {
    const { wrapper } = createTestQueryHarness();
    const { result } = renderHook(() => useClientForm(storedClient), {
      wrapper,
    });

    result.current.form.setValue("end_date", "2026-01-01", {
      shouldDirty: true,
      shouldValidate: true,
    });

    await waitFor(() => {
      expect(result.current.form.formState.isValid).toBe(false);
    });
  });
});
