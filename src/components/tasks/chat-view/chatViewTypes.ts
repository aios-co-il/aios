import type { OpenClosedFilter } from "@/lib/taskFilters";
import type { QuickTaskPayload } from "../QuickTaskInput";
import type { Task } from "../taskTypes";

export type ChatTask = Task;

export interface TasksChatViewProps {
  tasks: Array<ChatTask>;
  selectedTaskId: string | null;
  onSelectTask: (task: ChatTask | null) => void;
  onToggleComplete: (taskId: string, completed: boolean) => void;
  onDelete: (taskId: string, googleCalendarEventId?: string | null) => void;
  onMoveToBacklog?: (taskId: string) => void;
  onAddTask?: (payload: QuickTaskPayload) => void;
  isLoading?: boolean;
  clientsList?: Array<{ id: string; name: string }>;
  campaignersList?: Array<{ id: string; full_name: string }>;
  defaultCampaignerId?: string | null;
  openClosedFilter?: OpenClosedFilter;
  onOpenClosedFilterChange?: (value: OpenClosedFilter) => void;
  showAllRecurring?: boolean;
  onShowAllRecurringChange?: (value: boolean) => void;
  listSearch?: string;
  onListSearchChange?: (value: string) => void;
  hideListSearch?: boolean;
}
