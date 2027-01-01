import { bindToolRoute, type ToolRoute } from "../route.ts";
import { executeGetNavigationLink } from "../../executors/get-navigation-link.ts";

export const navigationRoutes: Record<string, ToolRoute> = {
  get_navigation_link: bindToolRoute(executeGetNavigationLink),
};
