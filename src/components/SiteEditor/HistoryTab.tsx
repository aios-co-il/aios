import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/formatDateTime";
import type { SiteDocument } from "@functions/_shared/site-write/types.ts";
import { useHistory } from "./useSiteEditor";

const ACTIONS: Record<string, string> = {
  save: "נשמר",
  publish: "פורסם",
  rollback: "הוחזר",
};

const ACTORS: Record<string, string> = {
  user: "",
  claude: " (Claude)",
  carmen: " (כרמן)",
};

/** The open document's versions, by whom and when, with a rollback for each saved one. */
export function HistoryTab(props: {
  stored: SiteDocument | undefined;
  rollingBack: boolean;
  onRollback: (toVersion: number) => void;
}) {
  const history = useHistory(props.stored?.id);

  if (!props.stored) {
    return (
      <p className="text-sm text-muted-foreground">
        למסמך הזה עוד אין היסטוריה.
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-2">
      {(history.data ?? []).map((revision) => (
        <li
          key={revision.id}
          className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
        >
          <span className="flex-1">
            גרסה {revision.version}:{" "}
            {ACTIONS[revision.action] ?? revision.action}
            {ACTORS[revision.actor_kind] ?? ""}
            <span className="ms-2 text-muted-foreground">
              {formatDateTime(revision.created_at)}
            </span>
          </span>
          {revision.action !== "publish" &&
            revision.version !== props.stored?.version && (
              <Button
                variant="outline"
                size="sm"
                disabled={props.rollingBack}
                onClick={() => props.onRollback(revision.version)}
              >
                החזרה ופרסום
              </Button>
            )}
        </li>
      ))}
    </ol>
  );
}
