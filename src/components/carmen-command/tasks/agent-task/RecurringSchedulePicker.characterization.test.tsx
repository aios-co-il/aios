import { createHash } from "node:crypto";
import { useState } from "react";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_RECURRING,
  PRESET_LABELS,
  buildCron,
  isUsableCron,
  type RecurringPreset,
  type RecurringSchedule,
} from "@/lib/taskSchedulePresets";
import { RecurringSchedulePicker } from "./RecurringSchedulePicker";
import type { AgentTaskFormState } from "./useAgentTaskForm";

vi.mock("@/components/ui/select", async () => {
  const fixture = await import("./RecurringSchedulePicker.test-fixture");
  return fixture.selectMock;
});

const presets = Object.keys(PRESET_LABELS) as Array<RecurringPreset>;
const seen: Array<RecurringSchedule> = [];

function Harness({ start, when }: { start: RecurringSchedule; when: string }) {
  const [rec, setRec] = useState(start);
  seen.push(rec);
  const cron = when === "recurring" ? buildCron(rec) : null;
  const cronOk = cron ? isUsableCron(cron) : true;
  const form = {
    when,
    rec,
    setRec,
    cron,
    cronOk,
    nextRun: cronOk && cron ? "2026-12-13T07:00:00.000Z" : null,
  } as unknown as AgentTaskFormState;
  return <RecurringSchedulePicker form={form} />;
}

function hash(html: string) {
  return createHash("sha1").update(html).digest("hex").slice(0, 12);
}

describe("RecurringSchedulePicker characterization", () => {
  it("renders each preset, and nothing when not recurring", () => {
    const out: Array<string> = [];
    for (const when of ["recurring", "now"]) {
      for (const preset of presets) {
        for (const cron of ["0 9 * * 0-4", "* * * * *"]) {
          const { container, unmount } = render(
            <Harness
              start={{ ...DEFAULT_RECURRING, preset, cron }}
              when={when}
            />,
          );
          out.push(`${when} ${preset} ${cron} ${hash(container.innerHTML)}`);
          unmount();
        }
      }
    }
    expect(out).toMatchSnapshot();
  });

  it("changes the schedule through every control", () => {
    const steps: Array<unknown> = [];
    for (const preset of presets) {
      seen.length = 0;
      const { container, unmount } = render(
        <Harness start={{ ...DEFAULT_RECURRING, preset }} when="recurring" />,
      );
      const selects = Array.from(container.querySelectorAll("select"));
      const inputs = Array.from(container.querySelectorAll("input"));
      selects.slice(1).forEach((select) => {
        const options = Array.from(select.querySelectorAll("option"));
        fireEvent.change(select, {
          target: { value: options[options.length - 1].value },
        });
      });
      inputs.forEach((input) => {
        const value =
          input.type === "time"
            ? "07:45"
            : input.type === "number"
              ? "17"
              : "*/10 * * * *";
        fireEvent.change(input, { target: { value } });
      });
      for (const next of presets) {
        fireEvent.change(
          container.querySelector("select") as HTMLSelectElement,
          {
            target: { value: next },
          },
        );
      }
      steps.push({ preset, states: [...seen], text: container.textContent });
      unmount();
    }
    expect(steps).toMatchSnapshot();
  });
});
