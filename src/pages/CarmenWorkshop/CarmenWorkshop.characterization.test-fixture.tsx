import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";

export const workshopCharacterizationProject = {
  id: "p-1",
  tenant_id: "t-1",
  status: "draft",
  title: "סרט כרמן",
  client_id: null,
  payload: { format: "9:16", workshop: { kind: "film" } },
};

export function renderCarmenWorkshopHarness(
  ui: ReactElement,
  path = "/",
): RenderResult & { queryClient: QueryClient } {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    queryClient,
    ...render(
      <MemoryRouter initialEntries={[path]}>
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
      </MemoryRouter>,
    ),
  };
}
