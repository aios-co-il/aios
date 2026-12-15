import { Button } from "@/components/ui/button";
import type { SiteDocument } from "@functions/_shared/site-write/types.ts";
import { changeSummary } from "./changeSummary";

/** Save and publish for the open document, with what publishing would change. */
export function PublishBar(props: {
  stored: SiteDocument | undefined;
  dirty: boolean;
  saving: boolean;
  publishing: boolean;
  onSave: () => void;
  onPublish: () => void;
}) {
  const { stored } = props;
  const changes = stored ? changeSummary(stored.published, stored.draft) : [];
  const canPublish = !props.dirty && stored !== undefined && changes.length > 0;

  return (
    <div className="flex flex-col gap-2 border-b pb-3">
      <div className="flex items-center gap-2">
        <Button onClick={props.onSave} disabled={!props.dirty || props.saving}>
          {props.saving ? "שומר…" : "שמירת טיוטה"}
        </Button>
        <Button
          variant="secondary"
          onClick={props.onPublish}
          disabled={!canPublish || props.publishing}
        >
          {props.publishing ? "מפרסם…" : "פרסום"}
        </Button>
        <span className="text-sm text-muted-foreground">
          {props.dirty
            ? "יש שינויים שלא נשמרו"
            : stored
              ? `גרסה ${stored.version}${stored.published_version ? `, מפורסמת ${stored.published_version}` : ", לא פורסם"}`
              : "עדיין לא נשמר"}
        </span>
      </div>
      {!props.dirty && changes.length > 0 && (
        <ul className="list-disc ps-5 text-sm text-muted-foreground">
          {changes.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
