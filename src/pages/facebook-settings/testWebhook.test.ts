import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testFacebookWebhook } from "./testWebhook";

const invoke = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke } },
}));

beforeEach(() => {
  invoke.mockReset();
  invoke.mockResolvedValue({
    data: { success: true, lead_id: "lead" },
    error: null,
  });
});

afterEach(() => vi.restoreAllMocks());

describe("Facebook webhook test request", () => {
  it.each([undefined, null, false, {}, [], "", "  "])(
    "rejects unusable page identity %j before invoking the endpoint",
    async (page_id) => {
      await expect(testFacebookWebhook({ page_id }, "tenant")).rejects.toThrow(
        "יש לבחור עמוד",
      );
      expect(invoke).not.toHaveBeenCalled();
    },
  );

  it("requires the selected tenant before invoking the endpoint", async () => {
    await expect(
      testFacebookWebhook({ page_id: "page" }, undefined),
    ).rejects.toThrow();
    expect(invoke).not.toHaveBeenCalled();
  });

  it("sends the usable saved page, form and tenant explicitly", async () => {
    await expect(
      testFacebookWebhook(
        { page_id: 123, form_mappings: { form: {} } },
        "tenant",
      ),
    ).resolves.toEqual({ success: true, lead_id: "lead" });
    expect(invoke).toHaveBeenCalledWith("test-facebook-lead-webhook", {
      body: { page_id: "123", form_id: "form", tenant_id: "tenant" },
    });
  });

  it("parses an explicit endpoint failure without reporting success", async () => {
    invoke.mockResolvedValue({
      data: { error: "No matching integration found" },
      error: null,
    });

    await expect(
      testFacebookWebhook({ page_id: "page" }, "tenant"),
    ).resolves.toEqual({ error: "No matching integration found" });
  });

  it.each([
    null,
    [],
    {},
    { success: "true", lead_id: "lead" },
    { success: true },
    { success: true, lead_id: 42 },
  ])(
    "rejects malformed endpoint data %j instead of exposing it to the mutation",
    async (data) => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      invoke.mockResolvedValue({ data, error: null });

      await expect(
        testFacebookWebhook({ page_id: "page" }, "tenant"),
      ).rejects.toThrow("תשובה לא תקינה");
      expect(log).toHaveBeenCalledWith(
        "Invalid Facebook webhook test response",
        expect.any(Array),
      );
    },
  );

  it("preserves invocation errors before parsing a response", async () => {
    const error = new Error("Network failed");
    invoke.mockResolvedValue({ data: null, error });

    await expect(
      testFacebookWebhook({ page_id: "page" }, "tenant"),
    ).rejects.toBe(error);
  });
});
