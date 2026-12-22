import { ReplyMarkdown } from "@/components/ReplyMarkdown/ReplyMarkdown";
import { withInAppPlaybackMarkdown } from "@/lib/summaryPlaybackMarkdown";
import { Textarea } from "@/components/ui/textarea";
import { SUMMARY_PROSE_CLASS } from "./summaryProse";
import type { SummaryEditor } from "./useSummaryEditor";

/** The markdown editor (Ctrl/Cmd+Enter saves, Escape cancels). */
function SummaryDraft({ editor }: { editor: SummaryEditor }) {
  return (
    <Textarea
      value={editor.draft}
      onChange={(event) => editor.setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (
          (event.metaKey || event.ctrlKey) &&
          event.key === "Enter" &&
          editor.dirty
        ) {
          event.preventDefault();
          editor.save();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          editor.cancelEditing();
        }
      }}
      dir="rtl"
      className="flex-1 min-h-[320px] font-mono text-sm leading-6 resize-none"
      placeholder="כתוב את סיכום הפגישה ב-Markdown..."
      autoFocus
    />
  );
}

/** The summary as markdown, or (for an old summary with no in-app version) a link to its Word file. */
function SummaryView({
  summaryMd,
  recordingId,
  tenantSlug,
  hasDocx,
  onDownload,
}: {
  summaryMd: string;
  recordingId: string;
  tenantSlug: string | null;
  hasDocx: boolean;
  onDownload: () => void;
}) {
  const displayMd = withInAppPlaybackMarkdown(
    summaryMd,
    recordingId,
    tenantSlug,
  );
  return (
    <div className="flex-1 min-h-0 overflow-y-auto rounded-lg border bg-card p-5">
      {summaryMd ? (
        <div dir="rtl" className={SUMMARY_PROSE_CLASS}>
          <ReplyMarkdown>{displayMd}</ReplyMarkdown>
        </div>
      ) : (
        <div className="text-sm text-muted-foreground text-center py-8">
          לסיכום הזה אין עדיין גרסת תצוגה — הוא נוצר לפני השדרוג.
          {hasDocx && (
            <>
              {" "}
              ניתן{" "}
              <button
                type="button"
                onClick={onDownload}
                className="text-primary underline"
              >
                להוריד את קובץ ה-Word
              </button>{" "}
              או לכתוב סיכום כאן.
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** The draft while editing, otherwise the summary. */
export function SummaryContent(props: {
  editor: SummaryEditor;
  recordingId: string;
  tenantSlug: string | null;
  hasDocx: boolean;
  onDownload: () => void;
}) {
  if (props.editor.editing) {
    return <SummaryDraft editor={props.editor} />;
  }
  return (
    <SummaryView
      summaryMd={props.editor.summaryMd}
      recordingId={props.recordingId}
      tenantSlug={props.tenantSlug}
      hasDocx={props.hasDocx}
      onDownload={props.onDownload}
    />
  );
}
