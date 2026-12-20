import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import {
  CARMEN_ROLES,
  activeRoleSlugs,
  getRoleOrbTint,
} from "../../../supabase/functions/_shared/carmen/skin-roles";
import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import { getSkinPortrait } from "@/lib/carmenSkinPortraits";
import { getSessionSkin, setSessionSkin } from "@/lib/carmenSessionSkin";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { CarmenSkinSwitcher } from "./CarmenSkinSwitcher";
import { CarmenSessionVideoCard } from "./CarmenSessionVideoCard";

const state = vi.hoisted(() => ({
  tenantId: "tenant-a",
  pack: "classic",
  avatarStyle: { style: "character" } as { style: string } | undefined,
  identity: {
    displayName: "כרמן",
    skinAvatars: {} as Record<string, { avatarPath: string }>,
  },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: state.tenantId }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({
    buildPath: (path: string) => `/t/${state.tenantId}/${path}`,
    isReady: true,
  }),
}));
vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));
// The persona pick is its own feature; here no character is picked.
vi.mock("@/components/carmen/personas/useActivePersona", () => ({
  useActivePersona: () => null,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@tanstack/react-query", () => ({
  skipToken: Symbol("skipToken"),
  useQueryClient: () => ({ invalidateQueries: vi.fn(), setQueryData: vi.fn() }),
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQuery: ({ queryKey }: { queryKey: ReadonlyArray<unknown> }) => ({
    isLoading: false,
    isSuccess: true,
    data:
      queryKey[0] === "carmen-avatar-style"
        ? state.avatarStyle?.style
        : queryKey[0] === "carmen-agent"
          ? {
              id: "agent-a",
              metadata: {
                visual_identity: { skins: state.identity.skinAvatars },
              },
            }
          : queryKey[0] === "carmen-main-avatar-signed"
            ? undefined
            : queryKey[0] === "carmen-skin-avatar"
              ? queryKey[2]
                ? "https://example.com/tenant-portrait.webp"
                : undefined
              : queryKey[0] === "carmen-minime-pack"
                ? { pack: state.pack }
                : queryKey[0] === "carmen-skins-options"
                  ? [
                      ...CARMEN_ROLES.map((role) => ({
                        slug: role.slug,
                        name: role.name,
                        description: null,
                      })),
                      {
                        slug: "tenant-editor",
                        name: "עורכת וידאו",
                        description: null,
                      },
                      { slug: "qa", name: "QA", description: null },
                      { slug: "legal", name: "משפטי", description: null },
                    ]
                  : undefined,
  }),
}));

beforeEach(() => {
  state.tenantId = "tenant-a";
  state.pack = "classic";
  // Portrait tests run in the character style; the orb test switches it.
  state.avatarStyle = { style: "character" };
  state.identity.skinAvatars = {};
  setSessionSkin("tenant-a", null);
  setSessionSkin("tenant-b", null);
  stubRadixPointer();
});
const card = {
  ref: { current: null },
  size: 120,
  style: { left: 0, top: 0, width: 120 },
  handlers: {
    onPointerDown: vi.fn(),
    onPointerMove: vi.fn(),
    onPointerUp: vi.fn(),
    onPointerCancel: vi.fn(),
  },
  resizeHandle: {
    onKeyDown: vi.fn(),
    onPointerDown: vi.fn(),
    onPointerMove: vi.fn(),
    onPointerUp: vi.fn(),
    onPointerCancel: vi.fn(),
  },
} satisfies ComponentProps<typeof CarmenSessionVideoCard>["videoCard"];
function Session() {
  return (
    <>
      <CarmenSkinSwitcher />
      <CarmenSessionVideoCard videoCard={card} faceState="idle" />
    </>
  );
}

test("only the 11 main roles appear and every selection updates the real Zoom portrait", async () => {
  const user = userEvent.setup();
  const { container } = render(<Session />);
  for (const role of [...CARMEN_ROLES.slice(1), CARMEN_ROLES[0]]) {
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    const options = await screen.findAllByRole("option");
    expect(options).toHaveLength(11);
    expect(
      screen.queryByRole("option", { name: "QA" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "משפטי" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: role.name }));
    await waitFor(() =>
      expect(
        container.querySelector(".carmen-session-character"),
      ).toHaveAttribute("src", getSkinPortrait(role.slug) || CARMEN_CHARACTER),
    );
    expect(getSessionSkin("tenant-a")).toBe(role.slug);
    expect(getSessionSkin("tenant-b")).toBeNull();
  }
});

test("a tenant's custom skin portrait wins over the role default in the Zoom window", () => {
  state.identity.skinAvatars = {
    campaigner: {
      avatarPath: "tenant-a/agent-avatars/skins/campaigner/custom.webp",
    },
  };
  setSessionSkin("tenant-a", "campaigner");
  const { container } = render(<Session />);
  expect(container.querySelector(".carmen-session-character")).toHaveAttribute(
    "src",
    "https://example.com/tenant-portrait.webp",
  );
});

test("the לילו pack's full-body art is shown whole in the Zoom window, not cropped", () => {
  state.pack = "lilo";
  const { container } = render(<Session />);

  const portrait = container.querySelector(".carmen-session-character");
  expect(portrait).toHaveAttribute(
    "src",
    "/brand/minime-packs/lilo/marketing_manager.webp",
  );
  expect(portrait).toHaveClass("is-pack");
});

test("a classic portrait keeps the head-and-shoulders crop", () => {
  const { container } = render(<Session />);

  expect(container.querySelector(".carmen-session-character")).not.toHaveClass(
    "is-pack",
  );
});

test("in the Mini Me style the Zoom window shows the Mini Me", () => {
  state.avatarStyle = { style: "minime" };
  setSessionSkin("tenant-a", "campaigner");
  const { container } = render(<Session />);
  expect(container.querySelector(".carmen-session-character")).toBeNull();
  expect(container.querySelector(".orb-buddy")).toBeNull();
  expect(container.querySelector(".mini-me")).not.toBeNull();
});

test("by default the Zoom window shows the humanised orb in the skin's color", () => {
  state.avatarStyle = undefined;
  setSessionSkin("tenant-a", "campaigner");
  const { container } = render(<Session />);
  expect(container.querySelector(".carmen-session-character")).toBeNull();
  expect(container.querySelector(".orb-buddy")).toHaveStyle({
    "--orb-tint": getRoleOrbTint("campaigner"),
  });
});

test("category grouping retains specialists while honoring disabled and pinned skins", () => {
  expect(activeRoleSlugs("web_builder")).toContain("qa");
  expect(activeRoleSlugs("copywriter")).toContain("content_writer");
  expect(activeRoleSlugs("seo")).toContain("geo");
  expect(activeRoleSlugs("analyst")).toContain("data");
  expect(activeRoleSlugs("web_builder", ["security"], ["qa"])).not.toContain(
    "security",
  );
  expect(activeRoleSlugs("web_builder", ["security"], ["qa"])).not.toContain(
    "qa",
  );
  expect(activeRoleSlugs("web_builder", ["web_builder"])).toEqual([]);
  expect(activeRoleSlugs("legal")).toEqual(["legal"]);
  expect(activeRoleSlugs("qa")).toEqual(["qa"]);
});

test("a tenant-named internal skin uses the same portrait in the active identity", () => {
  setSessionSkin("tenant-a", "tenant-editor");
  const { container } = render(<Session />);
  expect(container.querySelector(".carmen-session-character")).toHaveAttribute(
    "src",
    getSkinPortrait("video_editor"),
  );
});
