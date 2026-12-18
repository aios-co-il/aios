import { useParams } from "react-router-dom";
import { SharedTableReport } from "@/components/SharedTable/SharedTableReport";
import { useSnapshotParam } from "./useSnapshotParam";

/** The /shared/table/:shareToken route: one report as its share link shows it. */
export default function SharedTable() {
  const { shareToken } = useParams();
  const summaryOnly = useSnapshotParam();
  return shareToken ? (
    <SharedTableReport shareToken={shareToken} summaryOnly={summaryOnly} />
  ) : null;
}
