import { vi } from "vitest";
import type { AiModel, ConnectedProviders } from "@/hooks/useAiModels";

/** What the model hooks answer, and what the selector did. */
const brainState = vi.hoisted(() => ({
  models: [] as Array<unknown>,
  connected: undefined as unknown,
  connLoading: false,
  allLoading: false,
  navigated: [] as Array<string>,
}));

export { brainState };

vi.mock("@/hooks/useAiModels", () => ({
  useAiModels: () => ({
    data: brainState.models,
    isLoading: brainState.allLoading,
  }),
  useConnectedAiModels: () => {
    const c = brainState.connected as ConnectedProviders | undefined;
    const models = brainState.models as Array<AiModel>;
    return {
      data: c ? models.filter((m) => c[m.family]) : [],
      isLoading: brainState.connLoading,
      connected: c,
    };
  },
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (p: string) => `/t/acme${p}` }),
}));
vi.mock("react-router-dom", () => ({
  useNavigate: () => (p: string) => brainState.navigated.push(p),
}));

/** A catalog with every badge and every family. */
export const brainModels: Array<AiModel> = [
  {
    id: "google/gemini-2.5-flash",
    alias: "gem-flash",
    label: "Gemini Flash",
    family: "google",
    cheap: true,
  },
  {
    id: "google/gemini-3.1-pro-preview",
    label: "Gemini Pro",
    family: "google",
    isLatest: true,
    recommended: true,
  },
  { id: "openai/gpt-5", alias: "gpt5", label: "GPT-5", family: "openai" },
  {
    id: "anthropic/claude-sonnet-4-6",
    label: "Claude Sonnet",
    family: "anthropic",
    recommended: true,
  },
  { id: "manus/x", label: "Manus", family: "manus", cheap: true },
];

/** Connection states the grid walks through. */
export const brainConnections: Array<ConnectedProviders | undefined> = [
  { google: true, openai: true, anthropic: true, manus: true },
  { google: true, openai: false, anthropic: false, manus: false },
  { google: false, openai: false, anthropic: false, manus: false },
  undefined,
];

/** Engine values: none, alias, id, legacy, other family, unknown. */
export const brainValues = [
  null,
  "gem-flash",
  "google/gemini-2.5-flash",
  "gemini-1.5-flash",
  "openai/claude-sonnet",
  "anthropic/claude-sonnet-4-6",
  "manus/x",
  "nope",
];
