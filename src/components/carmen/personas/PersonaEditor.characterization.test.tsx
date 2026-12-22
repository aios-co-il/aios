import { createHash } from "node:crypto";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PersonaEditor } from "./PersonaEditor";
import { characterEditor, editorPersonas } from "./PersonaEditor.test-fixture";
import { withTestQuery } from "@/test/withTestQuery";

vi.mock("@/hooks/useCarmenIdentity", () => ({
  useCarmenIdentity: () => ({ image: "carmen.png", custom: false }),
}));

function hash(html: string) {
  return createHash("sha1").update(html).digest("hex").slice(0, 12);
}

const flags = [false, true];

describe("PersonaEditor characterization", () => {
  it("renders every persona, ownership, role, busy and delete combination", () => {
    const out: Array<string> = [];
    editorPersonas.forEach((persona, p) => {
      for (const isOwn of flags) {
        for (const canManageOrg of flags) {
          for (const busy of flags) {
            for (const withDelete of flags) {
              const { container, unmount } = render(
                withTestQuery(
                  <PersonaEditor
                    persona={persona}
                    busy={busy}
                    characterEditor={characterEditor}
                    isOwn={isOwn}
                    canManageOrg={canManageOrg}
                    onSave={vi.fn()}
                    onDelete={withDelete ? vi.fn() : undefined}
                    onCancel={vi.fn()}
                  />,
                ),
              );
              out.push(
                `${p} own=${isOwn} org=${canManageOrg} busy=${busy} del=${withDelete} ${hash(container.innerHTML)}`,
              );
              unmount();
            }
          }
        }
      }
    });
    expect(out).toMatchSnapshot();
  });

  it("saves the draft with parsed call words and the chosen scope", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onCancel = vi.fn();
    const onDelete = vi.fn();
    render(
      <PersonaEditor
        persona={null}
        busy={false}
        isOwn={false}
        canManageOrg
        onSave={onSave}
        onDelete={onDelete}
        onCancel={onCancel}
      />,
    );
    const save = screen.getByRole("button", { name: "שמירה" });
    const states: Array<unknown> = [(save as HTMLButtonElement).disabled];
    await user.type(screen.getByLabelText("שם (חובה)"), "נובה");
    states.push((save as HTMLButtonElement).disabled);
    const inputs = screen.getAllByRole("textbox");
    fireEvent.change(inputs[1], { target: { value: "נובה, nova , " } });
    states.push((save as HTMLButtonElement).disabled);
    await user.click(screen.getByRole("radio", { name: "לכל הארגון" }));
    fireEvent.submit(save.closest("form") as HTMLFormElement);
    await user.click(screen.getByRole("button", { name: "ביטול" }));
    await user.click(screen.getByRole("button", { name: "מחיקת הדמות" }));
    fireEvent.change(inputs[1], { target: { value: "a" } });
    states.push(
      (save as HTMLButtonElement).disabled,
      document.body.textContent,
    );
    fireEvent.submit(save.closest("form") as HTMLFormElement);
    expect({
      states,
      saves: onSave.mock.calls,
      cancels: onCancel.mock.calls.length,
      deletes: onDelete.mock.calls.length,
    }).toMatchSnapshot();
  });
});
