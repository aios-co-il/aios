import type { ComponentProps } from "react";
import { ProjectRouteSelector } from "../ProjectRouteSelector";
import { ProjectThreadButton } from "./ProjectThreadButton";

type Routes = ComponentProps<typeof ProjectRouteSelector>["routes"];

/**
 * The project picker with the thread of the picked project beside it; with none picked, of the
 * default project, which answers then.
 */
export function ProjectPickRow({
  routes,
  value,
  onChange,
}: {
  routes: ReadonlyArray<Routes[number] & { is_default: boolean }>;
  value: string | null;
  onChange: (routeId: string | null) => void;
}) {
  const talksTo =
    routes.find((route) => route.id === value) ??
    routes.find((route) => route.is_default);

  return (
    <div className="flex w-full gap-2">
      <ProjectRouteSelector
        routes={routes}
        value={value}
        onChange={onChange}
        className="h-9 w-full min-w-0"
      />
      {talksTo ? (
        <ProjectThreadButton
          talksTo={{ routeId: talksTo.id }}
          label={talksTo.label}
        />
      ) : null}
    </div>
  );
}
