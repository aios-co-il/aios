import { beforeEach, describe, expect, it, vi } from "vitest";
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
});
