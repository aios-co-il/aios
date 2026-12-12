import { createHash } from "node:crypto";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { html, settle } from "./edit-client/editClientUi.test-fixture";
import { teamMemberCase } from "./teamMemberCases.test-fixture";
import { TeamMemberHarness } from "./TeamMemberHarness.test-fixture";

/** Opens, searches, picks and submits as seeded, hashing every shot. */
async function digestOf(seed: number): Promise<string> {
  const c = teamMemberCase(seed);
  const log: Array<string> = [];
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(
    <TeamMemberHarness c={c} onSubmit={(v) => log.push(JSON.stringify(v))} />,
  );
  await settle();
  const shots = [html()];
  for (const [kind, pick] of c.actions) {
    const search = screen.queryByPlaceholderText("חפש איש צוות...");
    const options = screen.queryAllByRole("option");
    if (kind < 0.25) {
      shots.push("open");
      await user.click(screen.getByLabelText("איש צוות אחראי"));
    } else if (kind < 0.45 && search) {
      shots.push("type");
      await user.type(search, pick < 0.5 ? "דנה" : "o");
    } else if (kind < 0.8 && options.length > 0) {
      const el = options[Math.floor(pick * options.length)];
      shots.push("pick " + el.textContent);
      await user.click(el);
    } else {
      shots.push("submit");
      await user.click(screen.getByRole("button", { name: "בדוק שיוך" }));
    }
    await settle();
    shots.push(html());
  }
  cleanup();
  const state = JSON.stringify({ shots, log });
  return createHash("sha256").update(state).digest("hex").slice(0, 12);
}

describe("AddTaskTeamMemberSelector characterization", () => {
  it("picks and submits the same for 200 seeded selectors", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 200; seed++) {
      digests.push(seed + ":" + (await digestOf(seed)));
    }
    expect(digests.join(" ").match(/.{1,130}/g)).toMatchSnapshot();
  }, 400_000);
});
