import SharedDashboard from "./SharedDashboard";
import { useSnapshotParam } from "./useSnapshotParam";

/**
 * The public dashboard share link. With `?snapshot=1` it renders the summary
 * the render worker photographs for a scheduled report picture.
 */
export default function SharedDashboardRoute() {
  return <SharedDashboard snapshotMode={useSnapshotParam()} />;
}
