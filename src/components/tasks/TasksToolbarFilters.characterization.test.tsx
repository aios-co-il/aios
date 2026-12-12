/**
 * Characterization test for TasksToolbarFilters: seeded props and clicks,
 * with every DOM state and callback hashed into one pinned digest.
 */
import { createHash } from "node:crypto";
import { useState } from "react";
import { cleanup, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TaskPeriodFilter } from "@/lib/taskFilters";
import {
  TasksToolbarFilters,
  type TaskRelatedPick,
} from "./TasksToolbarFilters";
import { step } from "./toolbar-filters/toolbarSteps.test-fixture";
import {
  out,
  rng,
  seededWorld,
  type ToolbarWorld,
} from "./toolbar-filters/toolbarWorld.test-fixture";

vi.mock("@/components/ui/select", async () => {
  const s = await import("./toolbar-filters/toolbarStubs.test-fixture");
  return {
    Select: s.Select,
    SelectTrigger: s.Box,
    SelectValue: s.SelectValue,
    SelectContent: s.Pass,
    SelectItem: s.SelectItem,
  };
});
vi.mock("@/components/ui/popover", async () => {
  const s = await import("./toolbar-filters/toolbarStubs.test-fixture");
  return {
    Popover: s.Popover,
    PopoverTrigger: s.PopoverTrigger,
    PopoverContent: s.PopoverContent,
  };
});
vi.mock("@/components/ui/command", async () => {
  const s = await import("./toolbar-filters/toolbarStubs.test-fixture");
  return {
    Command: s.Box,
    CommandInput: s.CommandInput,
    CommandList: s.Box,
    CommandEmpty: s.Box,
    CommandGroup: s.CommandGroup,
    CommandItem: s.CommandItem,
  };
});
vi.mock("@/hooks/useTerminology", () => ({
  useTerminology: () => ({
    t: (key: string, plural?: boolean) => `[${key}${plural ? "+" : ""}]`,
  }),
}));

const RUNS = Number(process.env.TOOLBAR_RUNS ?? 800);
const STEPS = 14;
const DIGEST =
  "9c460b50d5f87325a0132f89e89d6deb3c332eac9665583d64829b3474350990";

/** The page around the toolbar: keeps the filters it is told about, or only logs them. */
function Harness({ world }: { world: ToolbarWorld }) {
  const [campaigner, setCampaigner] = useState(world.campaignerFilter);
  const [related, setRelated] = useState<TaskRelatedPick>({
    relatedKind: world.relatedKind,
    relatedId: world.relatedId,
    relatedLabel: world.relatedLabel,
  });
  const [period, setPeriod] = useState<TaskPeriodFilter>(world.period);
  const keep = world.controlled;
  return (
    <TasksToolbarFilters
      campaignerFilter={campaigner}
      onCampaignerFilterChange={(v) => {
        out.log.push(`campaigner ${v}`);
        if (keep) {
          setCampaigner(v);
        }
      }}
      campaignerFilterDisabled={world.campaignerFilterDisabled}
      campaignersList={world.campaignersList}
      relatedKind={related.relatedKind}
      relatedId={related.relatedId}
      relatedLabel={related.relatedLabel}
      onRelatedChange={(v) => {
        out.log.push(`related ${JSON.stringify(v)}`);
        if (keep) {
          setRelated(v);
        }
      }}
      clientsList={world.clientsList}
      leadsList={world.leadsList}
      period={period}
      onPeriodChange={(v) => {
        out.log.push(`period ${v}`);
        if (keep) {
          setPeriod(v);
        }
      }}
      onSaveFilterPreset={
        world.hasSave ? () => out.log.push("save") : undefined
      }
      saveDisabled={world.saveDisabled}
      layout={world.layout}
    />
  );
}

function playRun(seed: number): string {
  const r = rng(seed);
  const world = seededWorld(r);
  out.log = [];
  render(<Harness world={world} />);
  const trace: Array<unknown> = [document.body.innerHTML];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r), out.log.splice(0), document.body.innerHTML);
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("TasksToolbarFilters (characterization)", () => {
  it("plays the seeded runs to the pinned digest", () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.TOOLBAR_FROM ?? 0); i < RUNS; i++) {
      const h = playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
