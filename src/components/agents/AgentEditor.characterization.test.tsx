import { carmenAgent, editorDb, plainAgent } from "./AgentEditor.test-fixture";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import type { Tables } from "@/integrations/supabase/types";
import { AgentEditor, type AgentEditorProps } from "./AgentEditor";

stubRadixPointer();

beforeEach(() => {
  editorDb.calls.length = 0;
  editorDb.fail = false;
});

/** The markup without generated Radix ids. */
function html(el: Element) {
  return el.innerHTML.replace(/radix-:r\w+:/g, "radix-id");
}

function renderEditor(
  agent: object,
  props: Omit<AgentEditorProps, "agent"> = {},
  url = "/t/acme/agents?x=1",
) {
  return render(
    withTestQuery(
      <MemoryRouter initialEntries={[url]}>
        <AgentEditor agent={agent as Tables<"ai_agents">} {...props} />
        <LocationProbe />
      </MemoryRouter>,
    ),
  );
}

async function openMenu() {
  await userEvent.click(screen.getByRole("button", { name: /הגדרות סוכן/ }));
  return screen.getByRole("menu");
}

/** Shows where the router is, so URL writes and navigation are visible. */
function LocationProbe() {
  const l = useLocation();
  return <output data-testid="loc">{`${l.pathname}${l.search}`}</output>;
}

function loc() {
  return screen.getByTestId("loc").textContent;
}

function shown() {
  return [...document.querySelectorAll("[data-tab]")].map((e) => e.textContent);
}

describe("AgentEditor characterization", () => {
  it("renders a plain agent on its URL tab and switches tabs through the URL", async () => {
    const { container } = renderEditor(
      plainAgent,
      {},
      "/t/acme/agents?x=1&tab=runs",
    );
    expect(html(container)).toMatchSnapshot();
    expect(html(await openMenu())).toMatchSnapshot();
    await userEvent.click(screen.getByRole("menuitem", { name: "💰 עלות" }));
    expect([loc(), shown()]).toEqual([
      "/t/acme/agents?x=1&tab=cost",
      ["Cost(agent)"],
    ]);
    await userEvent.click(screen.getByRole("button", { name: /משימות סוכן/ }));
    expect(loc()).toBe("/t/acme/agent-tasks");
  });

  it("renders Carmen with her identity, WhatsApp tab and Carmen screen button", async () => {
    const { container } = renderEditor(carmenAgent);
    expect(html(container)).toMatchSnapshot();
    expect(html(await openMenu())).toMatchSnapshot();
    await userEvent.click(
      screen.getByRole("menuitem", { name: "📱 הרשאות WhatsApp" }),
    );
    expect(shown()).toEqual(["ConversationAccess(agent)"]);
    await userEvent.click(screen.getByRole("button", { name: /מסך כרמן/ }));
    expect(loc()).toBe("/t/acme/command-center?settings=");
  });

  it("keeps embedded tabs local and leaves the URL alone", async () => {
    const onTabChange = vi.fn();
    const onManageKeys = vi.fn();
    const { container } = renderEditor(
      carmenAgent,
      {
        embedded: true,
        onTabChange,
        onManageKeys,
      },
      "/t/acme/command-center?tab=runs",
    );
    expect(html(container)).toMatchSnapshot();
    await openMenu();
    await userEvent.click(
      screen.getByRole("menuitem", { name: "📋 משימות (סוכן זה)" }),
    );
    expect([loc(), shown(), onTabChange.mock.calls]).toEqual([
      "/t/acme/command-center?tab=runs",
      ["Tasks(agent,hideFullViewLink)"],
      [["tasks"]],
    ]);
  });

  it("follows a controlled tab and reports picks without switching", async () => {
    const onTabChange = vi.fn();
    renderEditor(plainAgent, { tab: "memory", onTabChange });
    expect(shown()).toEqual(["Memory(agent)"]);
    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "🧠 זיכרון" }));
    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "🎭 סקינז" }));
    expect([shown(), onTabChange.mock.calls, loc()]).toEqual([
      ["Memory(agent)"],
      [["memory"], ["skins"]],
      "/t/acme/agents?x=1",
    ]);
  });

  it("saves a new engine and reports a failed save", async () => {
    renderEditor(plainAgent, {}, "/t/acme/agents?tab=nope");
    expect(shown()).toEqual([]);
    expect(
      screen.getByRole("button", { name: /הגדרות סוכן/ }),
    ).toHaveTextContent("פרופיל");
    fireEvent.click(screen.getByRole("button", { name: "brain:gem-flash" }));
    await waitFor(() => expect(editorDb.calls).toHaveLength(3));
    editorDb.fail = true;
    fireEvent.click(screen.getByRole("button", { name: "brain:gem-flash" }));
    await waitFor(() => expect(editorDb.calls).toHaveLength(6));
    expect(editorDb.calls).toMatchSnapshot();
  });
});
