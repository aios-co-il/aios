/**
 * Characterization test for JoinMeetingBotDialog: seeded props, assistant
 * names and dispatch answers, then seeded typing, select picks, sends, held
 * dispatches and re-renders, with every DOM state, dispatch body and toast
 * hashed into one pinned digest.
 */
import { createHash } from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { JoinMeetingBotDialog } from "./JoinMeetingBotDialog";
import {
  out,
  pick,
  rng,
  seededProps,
} from "./join-meeting-bot/joinWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: {
    functions: {
      invoke: (await import("./join-meeting-bot/joinWorld.test-fixture"))
        .fakeInvoke,
    },
  },
}));
vi.mock("@/hooks/use-toast", async () => {
  const w = await import("./join-meeting-bot/joinWorld.test-fixture");
  return {
    useToast: () => ({
      toast: (t: unknown) => w.out.log.push(`toast ${JSON.stringify(t)}`),
    }),
  };
});
vi.mock("@/components/carmen-profile/CarmenPortrait", () => ({
  CarmenPortrait: () => null,
}));
vi.mock("@/hooks/useMeetingBotIdentity", async () => {
  const w = await import("./join-meeting-bot/joinWorld.test-fixture");
  return {
    useMeetingBotIdentity: () => ({
      assistantName: w.world.assistantName,
      botName: `${w.world.assistantName} · מתמלל ומסכם`,
      portrait: "/brand/carmen/carmen-character-hq.webp",
      portraitCustom: false,
    }),
  };
});
vi.mock("@/components/ui/select", async () => {
  const s = await import("./join-meeting-bot/joinStubs.test-fixture");
  return {
    Select: s.Select,
    SelectTrigger: s.Box,
    SelectValue: s.SelectValue,
    SelectContent: s.Box,
    SelectItem: s.SelectItem,
  };
});
vi.mock("@/components/ui/dialog", async () => {
  const s = await import("./join-meeting-bot/joinStubs.test-fixture");
  return {
    Dialog: s.Dialog,
    DialogContent: s.Box,
    DialogHeader: s.Box,
    DialogTitle: s.Box,
    DialogDescription: s.Box,
  };
});

const RUNS = Number(process.env.JOIN_RUNS ?? 600);
const STEPS = 18;
const DIGEST =
  "f8ca60a8d71ef15c659bbff91802fb1eeda6993a82ae3d87d3ec4e7381e872a8";

type R = () => number;
type Props = ReturnType<typeof seededProps>;

function dialog(p: Props) {
  return (
    <JoinMeetingBotDialog
      open={p.open}
      onOpenChange={(open) => out.log.push(`open ${open}`)}
      tenantId={p.tenantId}
      clients={p.clients}
      campaigners={p.campaigners}
      agencies={p.agencies}
      defaultClientId={p.defaultClientId}
    />
  );
}

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

function step(r: R, props: Props, rerender: (p: Props) => void): string {
  const roll = r();
  if (roll < 0.12 || (out.held.length > 0 && roll < 0.4)) {
    const held = out.held.splice(0);
    held.forEach((release) => release());
    return `release:${held.length}`;
  }
  if (roll < 0.4) {
    const fields = Array.from(
      document.body.querySelectorAll<HTMLInputElement>("input, textarea"),
    );
    // Fill an empty meeting link first more often, so sends happen.
    const emptyLink = fields.find((f) => f.tagName === "TEXTAREA" && !f.value);
    const el = emptyLink && r() < 0.6 ? emptyLink : pick(r, fields);
    if (!el) {
      return "type:none";
    }
    const value =
      el.tagName === "TEXTAREA"
        ? pick(r, ["", "  https://zoom.us/j/1  ", "meet.google.com/abc", " "])
        : pick(r, ["", " סטטוס ", "Q3"]);
    fireEvent.change(el, { target: { value } });
    return `type:${el.tagName}:${value}`;
  }
  if (roll < 0.82) {
    const all = Array.from(document.body.querySelectorAll("button"));
    const send = all.filter((b) => b.textContent?.startsWith("שלח את"));
    const buttons = send.length > 0 && r() < 0.5 ? send : all;
    const el = pick(r, buttons);
    if (!el) {
      return "click:none";
    }
    fireEvent.click(el);
    return `click:${el.dataset.value ?? el.dataset.testid ?? el.textContent}:${el.disabled}`;
  }
  const kind = pick(r, ["toggle", "agencies", "default"]);
  const next =
    kind === "toggle"
      ? { ...props, open: !props.open }
      : kind === "agencies"
        ? {
            ...props,
            agencies: [{ id: "a-9", name: "חדשה", is_default: true }],
          }
        : { ...props, defaultClientId: pick(r, [undefined, "c-1"]) };
  rerender(next);
  return `rerender:${kind}`;
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  let props = seededProps(r);
  out.log = [];
  out.held = [];
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  function wrap(p: Props) {
    return (
      <QueryClientProvider client={queryClient}>
        {dialog(p)}
      </QueryClientProvider>
    );
  }
  const view = render(wrap(props));
  await settle();
  const trace: Array<unknown> = [document.body.innerHTML, out.log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    const s = step(r, props, (p) => {
      props = p;
      view.rerender(wrap(p));
    });
    await settle();
    trace.push(s, out.log.splice(0), document.body.innerHTML);
  }
  cleanup();
  queryClient.clear();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("JoinMeetingBotDialog (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.JOIN_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
