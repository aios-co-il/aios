import { act, cleanup, render, waitFor } from "@testing-library/react";
import { createRef, type RefObject } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { StoredDispatchError } from "@functions/_shared/agent-channel/dispatch-contract.ts";
import { CarmenChatBar, type CarmenChatBarHandle } from "./CarmenChatBar";
import { useBrainChannel } from "./useBrainChannel";
import type { RealtimeCallbacks } from "./realtimeVoice";
import { channel, resetChannel } from "./brainChannelApi.test-fixture";
import { resetChat } from "./CarmenChatBar.test-fixture";
import {
  backend,
  resetBackend,
} from "./choices/carmenChoiceQueries.test-fixture";

const state = vi.hoisted(() => ({
  status: 409,
  receipt: true,
  voice: null as RealtimeCallbacks | null,
}));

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

vi.mock("./brainChannelApi", async () => {
  const { fakeBrainChannelApi } =
    await import("./brainChannelApi.test-fixture");
  const { StoredDispatchError } =
    await import("@functions/_shared/agent-channel/dispatch-contract.ts");

  return {
    ...fakeBrainChannelApi,
    postChannel: async (body: { action: string }) =>
      body.action === "send"
        ? {
            ok: false,
            status: state.status,
            json: {
              error: "Unable to replay stored dispatch result",
              ...(state.receipt ? { code: StoredDispatchError.code } : {}),
            },
          }
        : fakeBrainChannelApi.postChannel(body),
  };
});

vi.mock("./realtimeVoice", () => ({
  startRealtimeVoice: async (
    _secret: string,
    _model: string,
    callbacks: RealtimeCallbacks,
  ) => {
    state.voice = callbacks;

    return {
      stop: vi.fn(),
      setMicMuted: vi.fn(),
      setOutputMuted: vi.fn(),
      speakText: vi.fn(),
    };
  },
}));

vi.mock("@/hooks/useCarmenIdentity", () => ({
  useCarmenIdentity: () => ({ name: "כרמן" }),
}));

vi.mock("@/hooks/useCarmenSkins", () => ({
  useCarmenSkins: () => ({ data: [] }),
}));

vi.mock("@/components/carmen/CarmenAvatar", () => ({
  CarmenAvatar: () => null,
}));

/** Use the real send hook and live-voice callback together. */
function VoiceChat({ chatRef }: { chatRef: RefObject<CarmenChatBarHandle> }) {
  const brain = useBrainChannel("tenant-a");

  return brain.routesReady ? (
    <CarmenChatBar
      ref={chatRef}
      tenantId="tenant-a"
      brain={brain}
      onFaceState={() => {}}
      audioLevelRef={{ current: 0 }}
      startFresh
    />
  ) : null;
}

beforeEach(() => {
  localStorage.clear();
  resetBackend();
  resetChannel();
  resetChat();
  backend.row = { brain_slug: "internal", voice: null };
  channel.routes = channel.routes.filter((route) => route.slug === "internal");
  state.voice = null;
  state.receipt = true;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Mint the fake voice session and ask through the callback it received. */
async function askThroughVoice() {
  const runs: Array<string> = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;

    if (url.endsWith("/carmen-realtime-session")) {
      return Response.json({
        client_secret: "test-secret",
        model: "test-model",
      });
    }

    if (url.endsWith("/run-ai-agent")) {
      runs.push(url);

      return new Response('data: {"type":"token","content":"answer"}\n\n');
    }

    throw new Error(`Unexpected request: ${url}`);
  });
  const ref = createRef<CarmenChatBarHandle>();

  render(withTestQuery(<VoiceChat chatRef={ref} />));
  await waitFor(() => expect(ref.current).not.toBeNull());
  await act(async () => ref.current?.startVoice());
  await waitFor(() => expect(state.voice).not.toBeNull());
  const voice = state.voice;

  if (!voice) {
    throw new Error("Voice session was not opened");
  }

  let answer = "";

  await act(async () => {
    answer = await voice.onToolCall("question");
  });

  return { answer, runs };
}

describe("unreadable dispatch receipts", () => {
  it.each([409, 500])(
    "refuses a new live-voice run after HTTP %s",
    async (status) => {
      state.status = status;

      const { answer, runs } = await askThroughVoice();

      expect(answer).toContain(new StoredDispatchError().message);
      expect(runs).toEqual([]);
    },
  );

  it("retains the internal stream fallback for an unavailable gateway", async () => {
    state.status = 500;
    state.receipt = false;

    const { answer, runs } = await askThroughVoice();

    expect(answer).toBe("answer");
    expect(runs).toHaveLength(1);
  });
});
