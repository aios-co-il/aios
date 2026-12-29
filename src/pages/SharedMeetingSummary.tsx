import { useParams } from "react-router-dom";
import {
  FileText,
  ListChecks,
  Loader2,
  MessageSquareText,
  Sparkles,
} from "lucide-react";
import { ReplyMarkdown } from "@/components/ReplyMarkdown/ReplyMarkdown";
import { ReportSection } from "@/components/report-ui/ReportSection";
import { SUMMARY_PROSE_CLASS } from "@/components/recordings/SummaryViewerDialog";
import { AddTaskForm } from "@/components/SharedMeetingSummary/AddTaskForm";
import { SharedTaskList } from "@/components/SharedMeetingSummary/SharedTaskList";
import {
  useSharedMeetingSummary,
  useSharedTaskAction,
} from "@/components/SharedMeetingSummary/useSharedMeetingSummary";
import { whatsAppTextToMarkdown } from "@/components/SharedMeetingSummary/whatsAppTextToMarkdown";
import { stripPlaybackFromSummary } from "@/lib/summaryPlaybackMarkdown";

/**
 * Public meeting summary, opened by a share link: the short summary, tasks, full summary and (when
 * shared) transcript, all open in one scroll like a shared dashboard.
 */
export default function SharedMeetingSummary() {
  const { shareToken } = useParams<{ shareToken: string }>();
  const { data, isLoading, error } = useSharedMeetingSummary(shareToken);
  const taskAction = useSharedTaskAction(shareToken);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div
        dir="rtl"
        className="flex min-h-screen items-center justify-center p-6 text-center"
      >
        <p className="text-muted-foreground">
          הקישור לא נמצא או שאינו פעיל עוד.
        </p>
      </div>
    );
  }

  const meetingDate = data.start_time
    ? new Date(data.start_time).toLocaleDateString("he-IL")
    : "";
  const openCount = data.tasks.filter((task) => !task.done).length;

  return (
    <div
      dir="rtl"
      className="mx-auto min-h-screen max-w-4xl space-y-4 p-3 sm:p-8"
    >
      <header className="space-y-1 text-right">
        <h1 className="text-2xl font-bold">
          סיכום פגישה: {data.meeting_topic || "פגישה"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {[data.client_name, meetingDate].filter(Boolean).join(" · ")}
        </p>
      </header>

      {data.summary_short && (
        <ReportSection icon={Sparkles} title="סיכום קצר">
          <div className={SUMMARY_PROSE_CLASS}>
            <ReplyMarkdown>
              {whatsAppTextToMarkdown(
                stripPlaybackFromSummary(data.summary_short),
              )}
            </ReplyMarkdown>
          </div>
        </ReportSection>
      )}

      <ReportSection icon={ListChecks} title={`משימות (${openCount})`}>
        <div className="space-y-3">
          <SharedTaskList
            tasks={data.tasks}
            pending={taskAction.isPending}
            onToggle={(taskId, done) =>
              taskAction.mutate({ action: "set_done", task_id: taskId, done })
            }
          />
          <AddTaskForm
            pending={taskAction.isPending}
            onAdd={(task) => taskAction.mutate({ action: "add_task", ...task })}
          />
        </div>
      </ReportSection>

      <ReportSection icon={FileText} title="סיכום מלא">
        <div className={SUMMARY_PROSE_CLASS}>
          <ReplyMarkdown>
            {data.summary_md
              ? whatsAppTextToMarkdown(
                  stripPlaybackFromSummary(data.summary_md),
                )
              : "אין סיכום לפגישה הזו."}
          </ReplyMarkdown>
        </div>
      </ReportSection>

      {data.transcript && (
        <ReportSection icon={MessageSquareText} title="תמלול">
          <p className="whitespace-pre-wrap text-sm leading-7">
            {data.transcript}
          </p>
        </ReportSection>
      )}
    </div>
  );
}
