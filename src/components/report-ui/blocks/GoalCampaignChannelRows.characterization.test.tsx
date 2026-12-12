import { createHash } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { html } from "@/components/forms/edit-client/editClientUi.test-fixture";
import { goalCampaignCase } from "./goalCampaignCases.test-fixture";
import { GoalCampaignTable } from "./GoalCampaignTable";

/** Renders one seeded table, then hides the off campaigns when asked. */
function digestOf(seed: number): string {
  const c = goalCampaignCase(seed);
  render(
    <GoalCampaignTable
      goal={c.goal}
      scope={c.scope}
      metrics={c.metrics}
      currencies={c.currencies}
    />,
  );
  const shots = [html()];
  const toggle = screen.queryByLabelText(/כבויים/);
  if (c.toggle && toggle) {
    fireEvent.click(toggle);
    shots.push(html());
  }
  cleanup();
  return createHash("sha256")
    .update(shots.join("\n"))
    .digest("hex")
    .slice(0, 12);
}

describe("GoalCampaignTable rows characterization", () => {
  it("renders the same rows for 600 seeded tables", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 600; seed++) {
      digests.push(digestOf(seed));
    }
    expect(digests.join(" ").match(/.{1,130}/g)).toMatchSnapshot();
  }, 120_000);
});
