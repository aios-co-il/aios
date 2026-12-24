import { FunctionsHttpError } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { onboardingLinkErrorText } from "./onboardingLinkError";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

function httpError(status: number, body: unknown): FunctionsHttpError {
  return new FunctionsHttpError(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

describe("onboardingLinkErrorText", () => {
  it("explains an org without a question set", async () => {
    const text = await onboardingLinkErrorText(
      httpError(409, { error: "no_question_set" }),
    );
    expect(text).toContain("אין שאלון אונבורדינג");
  });

  it("keeps the generic text for any other failure", async () => {
    expect(
      await onboardingLinkErrorText(httpError(403, { error: "forbidden" })),
    ).toBe("לא הצלחנו ליצור קישור אונבורדינג");
    expect(await onboardingLinkErrorText(null)).toBe(
      "לא הצלחנו ליצור קישור אונבורדינג",
    );
  });
});
