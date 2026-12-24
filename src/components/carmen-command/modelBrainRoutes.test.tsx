import { describe, expect, it } from "vitest";
import {
  rememberRouteLabels,
  speakerLabel,
  type BrainRoute,
} from "@/lib/agentChannelRouting";
import { filterMessagesForRoute } from "@/lib/agentSeats";
import { conversationMatchesRoute } from "@/lib/seatConversations";

const gpt: BrainRoute = {
  id: "r-gpt",
  slug: "gpt-copy",
  label: "GPT קופי",
  route_type: "model",
  provider: "model",
  config: { color: "#ff0000" },
};
const gemini: BrainRoute = {
  id: "r-gem",
  slug: "gemini",
  label: "Gemini",
  route_type: "model",
  provider: "model",
};

describe("model brains", () => {
  it("each model brain keeps its own thread", () => {
    const msgs = [
      { role: "user", content: "to gpt", channel: "gpt-copy" },
      { role: "assistant", content: "gpt answer", speaker: "gpt-copy" },
      { role: "user", content: "to gemini", channel: "gemini" },
    ];
    expect(filterMessagesForRoute(msgs, gpt).map((m) => m.content)).toEqual([
      "to gpt",
      "gpt answer",
    ]);
    expect(filterMessagesForRoute(msgs, gemini)).toHaveLength(1);
    expect(
      conversationMatchesRoute(
        { brain_route_id: null, routing_mode: "model" },
        gpt,
      ),
    ).toBe(false);
  });

  it("replies show the brain's name", () => {
    rememberRouteLabels([gpt]);
    expect(speakerLabel("gpt-copy")).toBe("GPT קופי");
    expect(speakerLabel("cursor")).toBe("Cursor");
  });

  it("the smart router keeps replies from the model it picked on its own thread", () => {
    const smart: BrainRoute = {
      id: "r-smart",
      slug: "smart",
      label: "נתב חכם",
      route_type: "model",
      provider: "model",
      config: { router: "free_first" },
    };
    const msgs = [
      { role: "user", content: "שאלה", channel: "smart" },
      {
        role: "assistant",
        content: "תשובה",
        speaker: "gemini",
        channel: "smart",
      },
      {
        role: "assistant",
        content: "ישיר",
        speaker: "gemini",
        channel: "gemini",
      },
    ];
    expect(filterMessagesForRoute(msgs, smart).map((m) => m.content)).toEqual([
      "שאלה",
      "תשובה",
    ]);
    rememberRouteLabels([gemini]);
    expect(speakerLabel("gemini")).toBe("Gemini");
  });
});
