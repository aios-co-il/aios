import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import {
  DEFAULT_ASSISTANT_NAME,
  MARKETING_CAPTAIN_TENANT_ID,
  defaultAssistantName,
  orgAssistantName,
  orgDefaultAssistantName,
  personalAssistantName,
} from "../../../supabase/functions/_shared/carmen/assistant-name.ts";
import { CarmenChatBar } from "./CarmenChatBar";
import { resetChat } from "./CarmenChatBar.test-fixture";
import { resetChannel } from "./brainChannelApi.test-fixture";
import { resetBackend } from "./choices/carmenChoiceQueries.test-fixture";
import { useBrainChannel } from "./useBrainChannel";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("./CarmenChatBar.test-fixture")).fakeChatSupabase,
}));
vi.mock("@/hooks/useCurrentUser", async () => ({
  useCurrentUser: (await import("./choices/carmenChoiceQueries.test-fixture"))
    .fakeCurrentUser,
}));
vi.mock("@/contexts/ViewAsContext", async () => ({
  useViewAs: (await import("./choices/carmenChoiceQueries.test-fixture"))
    .fakeViewAs,
}));
vi.mock("sonner", async () => ({
  toast: {
    error: (await import("./choices/carmenChoiceQueries.test-fixture"))
      .toastError,
  },
}));
vi.mock(
  "./brainChannelApi",
  async () =>
    (await import("./brainChannelApi.test-fixture")).fakeBrainChannelApi,
);
vi.mock("@/hooks/useCarmenIdentity", () => ({
  useCarmenIdentity: () => ({ name: "לילו" }),
}));
vi.mock("@/hooks/useCarmenSkins", () => ({
  useCarmenSkins: () => ({ data: [] }),
}));
vi.mock("@/components/carmen/CarmenAvatar", () => ({
  CarmenAvatar: () => null,
}));

const TENANT = "tenant-a";

/** Minimal host for CarmenChatBar in default mode. */
function DefaultChatHost() {
  const brain = useBrainChannel(TENANT);

  return (
    <CarmenChatBar
      tenantId={TENANT}
      brain={brain}
      onFaceState={() => {}}
      audioLevelRef={{ current: 0 }}
    />
  );
}

describe("assistant name helpers", () => {
  it("defaults to Carmen globally and allows env override", () => {
    expect(DEFAULT_ASSISTANT_NAME).toBe("כרמן");
    expect(defaultAssistantName(undefined)).toBe("כרמן");
    expect(defaultAssistantName("לילו")).toBe("לילו");
  });

  it("defaults per org: Lilo for Marketing Captain, Carmen elsewhere", () => {
    expect(orgDefaultAssistantName(MARKETING_CAPTAIN_TENANT_ID)).toBe("לילו");
    expect(orgDefaultAssistantName("other-org")).toBe("כרמן");
    expect(
      orgAssistantName({ name: "כרמן" }, MARKETING_CAPTAIN_TENANT_ID),
    ).toBe("לילו");
    expect(orgAssistantName({ name: "כרמן" }, "other-org")).toBe("כרמן");
  });

  it("keeps an org custom name and prefers per-user custom display name", () => {
    expect(
      orgAssistantName({
        name: "כרמן",
        metadata: { visual_identity: { displayName: "מיני מי" } },
      }),
    ).toBe("מיני מי");
    expect(orgAssistantName({ name: "כרמן", metadata: {} })).toBe("כרמן");
    expect(personalAssistantName("כרמן", "כרמן", "לילו")).toBe("לילו");
    expect(personalAssistantName("מיני מי", "כרמן", null)).toBe("מיני מי");
    expect(personalAssistantName(null, "כרמן", null)).toBe("כרמן");
  });
});

describe("CarmenChatBar persona name", () => {
  beforeEach(() => {
    resetChat();
    resetChannel();
    resetBackend();
    localStorage.clear();
  });

  it("renders the persona name in placeholder, voice default, and empty state", () => {
    const { wrapper } = createTestQueryHarness();

    render(<DefaultChatHost />, { wrapper });

    expect(screen.getByPlaceholderText("כתוב ללילו…")).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "קול ברירת מחדל של לילו" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/בלי הודעות מלילו/)).toBeInTheDocument();
  });
});
