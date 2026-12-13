import { useSearchParams } from "react-router-dom";

/**
 * True when a share link is opened with `?snapshot=1`: the report's summary
 * only, as the client card photographs it, with the `data-snapshot-ready` and
 * `data-snapshot-end` markers the render worker's report picture waits for.
 */
export function useSnapshotParam(): boolean {
  const [searchParams] = useSearchParams();
  return searchParams.get("snapshot") === "1";
}
