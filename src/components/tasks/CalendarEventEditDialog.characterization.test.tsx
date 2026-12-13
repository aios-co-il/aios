/**
 * Characterization test for CalendarEventEditDialog: seeded events (valid,
 * odd and broken dates) and props, then seeded typing, button clicks and
 * re-renders, with every DOM state and callback hashed into one pinned digest.
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CalendarEventEditDialog } from "./CalendarEventEditDialog";
import {
  out,
  pick,
  rng,
  seededProps,
} from "./calendar-event-edit/eventEditWorld.test-fixture";

vi.mock("@/components/ui/dialog", async () => {
  const s = await import("./calendar-event-edit/eventEditStubs.test-fixture");
  return {
    Dialog: s.Dialog,
    DialogContent: s.Box,
    DialogHeader: s.Box,
    DialogTitle: s.Box,
    DialogFooter: s.Box,
  };
});
vi.mock("@/components/ui/alert-dialog", async () => {
  const s = await import("./calendar-event-edit/eventEditStubs.test-fixture");
  return {
    AlertDialog: s.Box,
    AlertDialogTrigger: s.Box,
    AlertDialogContent: s.Box,
    AlertDialogHeader: s.Box,
    AlertDialogTitle: s.Box,
    AlertDialogDescription: s.Box,
    AlertDialogFooter: s.Box,
    AlertDialogAction: s.AlertAction,
    AlertDialogCancel: s.AlertCancel,
  };
});

const RUNS = Number(process.env.EVENT_RUNS ?? 1500);
const STEPS = 12;
const DIGEST =
  "dee9323537583d0adabba90821be02aac27896c9cfa46fe19a90112100c24e0e";

type R = () => number;
type Props = ReturnType<typeof seededProps>;

function dialog(p: Props) {
  return (
    <CalendarEventEditDialog
      event={p.event}
      open={p.open}
      onOpenChange={(open) => out.log.push(`open ${open}`)}
      onSave={(id, data) => out.log.push(`save ${id} ${JSON.stringify(data)}`)}
      onDelete={(id) => out.log.push(`delete ${id}`)}
      onCreateTask={
        p.hasCreateTask
          ? (data) => out.log.push(`task ${JSON.stringify(data)}`)
          : undefined
      }
      isLoading={p.isLoading}
    />
  );
}

const VALUES: Record<string, Array<string>> = {
  date: ["2026-12-12", "", "2027-01-01"],
  time: ["10:15", "", "23:59"],
  text: ["כותרת חדשה", "", "x"],
  textarea: ["תיאור", ""],
};

function step(
  r: R,
  props: Props,
  rerender: (p: Props) => void,
  n: number,
): string {
  const roll = r();
  if (roll < 0.35) {
    const fields = Array.from(
      document.body.querySelectorAll<HTMLInputElement>("input, textarea"),
    );
    if (fields.length === 0) {
      return "type:none";
    }
    const el = pick(r, fields);
    const kind = el.tagName === "TEXTAREA" ? "textarea" : el.type || "text";
    const value = pick(r, VALUES[kind] ?? VALUES.text);
    fireEvent.change(el, { target: { value } });
    return `type:${el.id}:${value}`;
  }
  if (roll < 0.75) {
    const buttons = Array.from(document.body.querySelectorAll("button"));
    if (buttons.length === 0) {
      return "click:none";
    }
    const el = pick(r, buttons);
    fireEvent.click(el);
    return `click:${el.dataset.testid ?? el.textContent}`;
  }
  const kind = pick(r, ["new", "same", "copy", "toggle"]);
  const next =
    kind === "new"
      ? seededProps(r, n)
      : kind === "copy"
        ? { ...props, event: props.event && { ...props.event } }
        : kind === "toggle"
          ? { ...props, open: !props.open }
          : props;
  rerender(next);
  return `rerender:${kind}`;
}

function playRun(seed: number): string {
  const r = rng(seed);
  let props = seededProps(r, 0);
  out.log = [];
  const view = render(dialog(props));
  const trace: Array<unknown> = [document.body.innerHTML, out.log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    const s = step(
      r,
      props,
      (p) => {
        props = p;
        view.rerender(dialog(p));
      },
      i + 1,
    );
    trace.push(s, out.log.splice(0), document.body.innerHTML);
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("CalendarEventEditDialog (characterization)", () => {
  it("plays the seeded runs to the pinned digest", () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.EVENT_FROM ?? 0); i < RUNS; i++) {
      const h = playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
