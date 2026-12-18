import { vi } from "vitest";

/** What the hooks answer, and every style the picker saved. */
const styleState = vi.hoisted(() => ({
  style: "orbs" as string,
  isOwner: true,
  isSuperAdmin: false,
  saving: false,
  saved: [] as Array<string>,
}));

export { styleState };

vi.mock("@/hooks/useCarmenAvatarStyle", () => ({
  useCarmenAvatarStyle: () => ({
    orgStyle: styleState.style,
    setStyle: (s: string) => styleState.saved.push(s),
    saving: styleState.saving,
  }),
}));
vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({
    isOwner: styleState.isOwner,
    isSuperAdmin: styleState.isSuperAdmin,
  }),
}));
vi.mock("@/components/carmen/MiniMe/MiniMeGenderPicker", () => ({
  MiniMeGenderPicker: () => "gender-picker",
}));
vi.mock("@/components/carmen/CarmenMinimePackPicker", () => ({
  CarmenMinimePackPicker: () => "minime-pack-picker",
}));
