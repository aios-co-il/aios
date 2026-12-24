import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mergePersonas } from "./carmenPersonas";
import { PersonaSwitcher } from "./PersonaSwitcher";
import { withTestQuery } from "@/test/withTestQuery";

const state = vi.hoisted(() => ({
  activeKey: null as string | null,
  loaded: true,
  isOwner: false,
  choose: vi.fn(),
  saveVoice: vi.fn(),
  save: vi.fn(),
  remove: vi.fn(),
  onChosen: undefined as
    ((key: string, tenantId: string | null) => void) | undefined,
}));

vi.mock("./useCarmenPersonas", () => ({
  useCarmenPersonas: (options?: {
    onChosen?: (key: string, tenantId: string | null) => void;
  }) => {
    state.onChosen = options?.onChosen;
    return {
      personas: mergePersonas([], "me"),
      loaded: state.loaded,
      activeKey: state.activeKey,
      choose: state.choose,
      save: state.save,
      remove: state.remove,
      busy: false,
    };
  },
}));
vi.mock("@/components/carmen-command/choices/useCarmenChoices", () => ({
  useCarmenChoices: () => ({ saveVoice: state.saveVoice }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "me" }),
}));
vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ isOwner: state.isOwner, isSuperAdmin: false }),
}));
vi.mock("@/hooks/useCarmenIdentity", () => ({
  useCarmenIdentity: () => ({ image: "carmen.png", custom: false }),
}));
vi.mock("@/components/carmen/MiniMe/MiniMeGenderPicker", () => ({
  MiniMeGenderPicker: () => <div>gender picker</div>,
}));

describe("PersonaSwitcher", () => {
  beforeEach(() => {
    state.activeKey = null;
    state.loaded = true;
    state.isOwner = false;
    vi.clearAllMocks();
  });

  it("offers Carmen, לילו, Mini Me, AIOS and זומי and picks one", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<PersonaSwitcher />));
    expect(screen.getAllByRole("radio", { checked: false })).toHaveLength(5);
    await user.click(screen.getByRole("radio", { name: /לילו/ }));
    expect(state.choose).toHaveBeenCalledWith("lilo");
    // The voice waits for the stored pick, then becomes לילו's own Dalit, not
    // the voice picked for the last character.
    expect(state.saveVoice).not.toHaveBeenCalled();
    // The voice goes to the org the pick was made in.
    state.onChosen?.("lilo", "org-a");
    expect(state.saveVoice).toHaveBeenCalledWith("dalit", {
      tenantId: "org-a",
    });
  });

  it("clears the voice for a character without its own one", async () => {
    state.activeKey = "lilo";
    const user = userEvent.setup();
    render(withTestQuery(<PersonaSwitcher />));
    await user.click(screen.getByRole("radio", { name: /כרמן/ }));
    state.onChosen?.("carmen", "org-a");
    expect(state.saveVoice).toHaveBeenCalledWith(null, { tenantId: "org-a" });
  });

  it("marks the picked character", () => {
    state.activeKey = "aios";
    render(withTestQuery(<PersonaSwitcher />));
    expect(screen.getByRole("radio", { name: /AIOS/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("creates a character for the user only by default, with its call words", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<PersonaSwitcher />));
    await user.click(screen.getByRole("button", { name: /דמות חדשה/ }));
    await user.type(screen.getByLabelText(/^שם/), "ג׳ארוויס");
    await user.type(screen.getByLabelText(/מילות הפעלה/), "ג׳ארוויס, ג׳רוויס");
    await user.click(screen.getByRole("button", { name: "שמירה" }));
    expect(state.save).toHaveBeenCalledWith(
      expect.objectContaining({
        persona: null,
        forOrg: false,
        draft: expect.objectContaining({
          displayName: "ג׳ארוויס",
          callWords: ["ג׳ארוויס", "ג׳רוויס"],
        }),
      }),
      expect.anything(),
    );
  });

  it("moves the pick with the arrow keys", async () => {
    state.activeKey = "carmen";
    const user = userEvent.setup();
    render(withTestQuery(<PersonaSwitcher />));
    screen.getByRole("radio", { name: /כרמן/ }).focus();
    await user.keyboard("{ArrowDown}");
    expect(state.choose).toHaveBeenCalledWith("lilo");
  });

  it("moves from the first card when nothing is picked yet", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<PersonaSwitcher />));
    screen.getByRole("radio", { name: /כרמן/ }).focus();
    await user.keyboard("{ArrowUp}");
    expect(state.choose).toHaveBeenCalledWith("zumi");
  });

  it("does not open an editor before the stored characters load", () => {
    state.loaded = false;
    render(withTestQuery(<PersonaSwitcher />));
    expect(
      screen.getByRole("button", { name: /עריכת מיני מי/ }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: /דמות חדשה/ })).toBeDisabled();
  });

  it("keeps a newer editor open when an earlier save finishes", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<PersonaSwitcher />));
    await user.click(screen.getByRole("button", { name: /עריכת כרמן/ }));
    await user.click(screen.getByRole("button", { name: "שמירה" }));
    const { onSuccess } = state.save.mock.calls[0][1];
    await user.click(screen.getByRole("button", { name: /עריכת AIOS/ }));
    act(() => onSuccess());
    expect(screen.getByText("עריכת AIOS")).toBeInTheDocument();
  });

  it("saves a member's edit of a built-in as their own version", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<PersonaSwitcher />));
    await user.click(screen.getByRole("button", { name: /עריכת מיני מי/ }));
    expect(screen.getByText(/נשמרים כגרסה שלך בלבד/)).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "לכל הארגון" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "שמירה" }));
    expect(state.save).toHaveBeenCalledWith(
      expect.objectContaining({ forOrg: false }),
      expect.anything(),
    );
  });

  it("lets an owner save a built-in for the whole org", async () => {
    state.isOwner = true;
    const user = userEvent.setup();
    render(withTestQuery(<PersonaSwitcher />));
    await user.click(screen.getByRole("button", { name: /עריכת מיני מי/ }));
    await user.click(screen.getByRole("radio", { name: "לכל הארגון" }));
    await user.click(screen.getByRole("button", { name: "שמירה" }));
    expect(state.save).toHaveBeenCalledWith(
      expect.objectContaining({ forOrg: true }),
      expect.anything(),
    );
  });

  it("refuses a greeting as a call word and blocks the save", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<PersonaSwitcher />));
    await user.click(screen.getByRole("button", { name: /דמות חדשה/ }));
    await user.type(screen.getByLabelText(/^שם/), "שלי");
    await user.type(screen.getByLabelText(/מילות הפעלה/), "היי");
    expect(screen.getByText(/מילה נפוצה מדי/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "שמירה" })).toBeDisabled();
  });
});
