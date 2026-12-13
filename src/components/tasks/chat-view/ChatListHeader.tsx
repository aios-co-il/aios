import { cn } from "@/lib/utils";
import type { OpenClosedFilter } from "@/lib/taskFilters";
import { QuickTaskInput } from "../QuickTaskInput";
import type { TasksChatViewProps } from "./chatViewTypes";
import { OpenClosedTabs } from "./OpenClosedTabs";
import { RecurringToggle } from "./RecurringToggle";
import { TasksChatSearchInput } from "./TasksChatSearchInput";

type HeaderProps = Pick<
  TasksChatViewProps,
  | "onShowAllRecurringChange"
  | "onAddTask"
  | "isLoading"
  | "clientsList"
  | "campaignersList"
  | "defaultCampaignerId"
> & {
  isMobile: boolean;
  hideListSearch: boolean;
  listSearch: string;
  setListSearch: (value: string) => void;
  openClosedFilter: OpenClosedFilter;
  setOpenClosedFilter: (value: OpenClosedFilter) => void;
  tabCounts: Record<OpenClosedFilter, number>;
  showAllRecurring: boolean;
};

/** Search, tabs, the recurring toggle and quick add above the chat list. */
export function ChatListHeader(props: HeaderProps) {
  const { onShowAllRecurringChange, onAddTask } = props;
  return (
    <div
      className={cn(
        "border-b bg-card shrink-0 space-y-2",
        props.isMobile ? "p-1.5" : "p-3",
      )}
    >
      {!props.hideListSearch && (
        <TasksChatSearchInput
          value={props.listSearch}
          onChange={props.setListSearch}
          className="w-full"
        />
      )}
      <OpenClosedTabs
        value={props.openClosedFilter}
        counts={props.tabCounts}
        onChange={props.setOpenClosedFilter}
      />
      {onShowAllRecurringChange && (
        <RecurringToggle
          value={props.showAllRecurring}
          onChange={onShowAllRecurringChange}
        />
      )}
      {onAddTask && (
        <QuickTaskInput
          onAddTask={onAddTask}
          disabled={props.isLoading}
          clientsList={props.clientsList}
          campaignersList={props.campaignersList}
          defaultCampaignerId={props.defaultCampaignerId}
        />
      )}
    </div>
  );
}
