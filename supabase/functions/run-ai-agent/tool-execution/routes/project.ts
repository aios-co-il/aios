import { bindToolRoute, type ToolRoute } from "../route.ts";
import { executeContactProject } from "../../executors/contact-project.ts";

export const projectRoutes: Record<string, ToolRoute> = {
  contact_project: bindToolRoute(executeContactProject),
};
