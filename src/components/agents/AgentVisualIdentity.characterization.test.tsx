import { identityAgent, identityDb } from "./AgentVisualIdentity.test-fixture";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { AgentVisualIdentity } from "./AgentVisualIdentity";

beforeEach(() => {
  identityDb.calls.length = 0;
  identityDb.tenantId = "tenant-a";
  identityDb.latest = { metadata: { other: 1 } };
  identityDb.invoke = {
    data: { avatar_url: "https://cdn/new.png", avatar_path: "p/new.png" },
    error: null,
  };
  identityDb.fail = "";
});

/** The markup without generated React ids. */
function html(el: Element) {
  return el.innerHTML.replace(/:r\w+:/g, "id");
}

/** Wait until the call log stops growing, then return a copy. */
async function settled() {
  let n = -1;
  while (n !== identityDb.calls.length) {
    n = identityDb.calls.length;
    await new Promise((r) => setTimeout(r, 20));
  }
  return identityDb.calls.slice();
}

function renderEditor(
  agent: Parameters<typeof AgentVisualIdentity>[0]["agent"],
) {
  return render(withTestQuery(<AgentVisualIdentity agent={agent} />));
}

function file(type: string, size: number) {
  return new File([new Uint8Array(size)], "a", { type });
}

function upload() {
  return screen.getByLabelText("העלאת תמונה");
}
function button(name: string) {
  return screen.getByRole("button", { name });
}

describe("AgentVisualIdentity characterization", () => {
  it("renders a saved identity, a bare agent, and a rerender", async () => {
    const view = renderEditor(identityAgent);
    expect(html(view.container)).toMatchSnapshot();
    view.rerender(
      withTestQuery(
        <AgentVisualIdentity
          agent={{
            ...identityAgent,
            metadata: { visual_identity: { avatarPath: "x/y.png" } },
          }}
        />,
      ),
    );
    expect(html(view.container)).toMatchSnapshot();
    view.unmount();
    const bare = renderEditor({ ...identityAgent, metadata: null });
    expect(html(bare.container)).toMatchSnapshot();
  });

  it("generates from a prompt, then saves the merged metadata", async () => {
    renderEditor(identityAgent);
    fireEvent.click(button("יצירת תמונת פרופיל"));
    await waitFor(() => expect(button("שמירת שם ותמונה")).toBeEnabled());
    fireEvent.change(screen.getByLabelText("שם לתצוגה"), {
      target: { value: "  לילו  " },
    });
    fireEvent.click(button("שמירת שם ותמונה"));
    await waitFor(() =>
      expect(identityDb.calls.filter((c) => c[0] === "toast")).toHaveLength(2),
    );
    expect(await settled()).toMatchSnapshot();
  });

  it("uploads: wrong type, too big, failed answer, then a good file", async () => {
    renderEditor(identityAgent);
    fireEvent.change(upload(), { target: { files: [file("image/gif", 10)] } });
    fireEvent.change(upload(), {
      target: { files: [file("image/png", 5 * 1024 * 1024 + 1)] },
    });
    identityDb.invoke = { data: { error: "quota" }, error: null };
    fireEvent.change(upload(), { target: { files: [file("image/png", 3)] } });
    await waitFor(() => expect(upload()).toBeEnabled());
    await settled();
    identityDb.invoke = { data: null, error: { message: "network" } };
    fireEvent.change(upload(), { target: { files: [file("image/webp", 3)] } });
    await settled();
    await waitFor(() => expect(upload()).toBeEnabled());
    identityDb.invoke = {
      data: { avatar_url: "https://cdn/up.png", avatar_path: "p/up.png" },
      error: null,
    };
    fireEvent.change(upload(), { target: { files: [file("image/jpeg", 3)] } });
    await waitFor(() =>
      expect(identityDb.calls.filter((c) => c[0] === "toast")).toHaveLength(5),
    );
    expect(await settled()).toMatchSnapshot();
    expect(html(document.body)).toMatchSnapshot();
  });

  it("resets to the default image and saves; reports read and write errors", async () => {
    renderEditor(identityAgent);
    fireEvent.click(button("תמונת ברירת מחדל"));
    identityDb.latest = { metadata: ["array"] };
    fireEvent.click(button("שמירת שם ותמונה"));
    await settled();
    identityDb.fail = "select";
    fireEvent.click(button("שמירת שם ותמונה"));
    await settled();
    identityDb.fail = "update";
    fireEvent.click(button("שמירת שם ותמונה"));
    expect(await settled()).toMatchSnapshot();
  });

  it("does nothing for another tenant, an empty prompt or an empty name", async () => {
    identityDb.tenantId = "tenant-b";
    const view = renderEditor(identityAgent);
    fireEvent.click(button("יצירת תמונת פרופיל"));
    fireEvent.click(button("שמירת שם ותמונה"));
    fireEvent.change(upload(), { target: { files: [file("image/png", 3)] } });
    view.unmount();
    identityDb.tenantId = "tenant-a";
    renderEditor({ ...identityAgent, metadata: null });
    fireEvent.change(screen.getByLabelText("שם לתצוגה"), {
      target: { value: "   " },
    });
    expect(button("שמירת שם ותמונה")).toBeDisabled();
    expect(button("יצירת תמונת פרופיל")).toBeDisabled();
    expect(await settled()).toEqual([]);
  });
});
