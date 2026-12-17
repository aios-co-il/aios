import type { ComponentProps } from "react";
import type { TaskDetailDialog } from "@/components/tasks/detail/TaskDetailDialog";

export interface CampaignerTasksTabProps {
  campaignerId: string;
  campaignerName: string;
}

export type DateFilter = "week" | "month" | "all";

export type DetailTask = NonNullable<
  ComponentProps<typeof TaskDetailDialog>["task"]
>;
