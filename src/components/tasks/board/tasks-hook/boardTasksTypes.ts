/** The options the board's task loading takes. */
import type { BoardTasksInput } from "../fetchBoardTasks";
import type { BoardViewFilterOptions } from "../filterBoardViewTasks";
import type { ViewAsResetInput } from "../useViewAsBoardReset";

export interface BoardTasksOptions
  extends
    Omit<BoardTasksInput, "tenantId">,
    Omit<BoardViewFilterOptions, "tenantId" | "mineIdentity" | "filters">,
    Omit<ViewAsResetInput, "setLocalTasks"> {
  tenantId: string | null | undefined;
  agencyIds: Array<string>;
  viewAsUserId: string | null | undefined;
  mineIdentityReady: boolean;
}
