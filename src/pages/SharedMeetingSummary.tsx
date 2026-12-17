import { useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { ReplyMarkdown } from "@/components/ReplyMarkdown/ReplyMarkdown";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SUMMARY_PROSE_CLASS } from "@/components/recordings/SummaryViewerDialog";
import { AddTaskForm } from "@/components/SharedMeetingSummary/AddTaskForm";
import { SharedTaskList } from "@/components/SharedMeetingSummary/SharedTaskList";
import {
  useSharedMeetingSummary,
  useSharedTaskAction,
} from "@/components/SharedMeetingSummary/useSharedMeetingSummary";
import { stripPlaybackFromSummary } from "@/lib/summaryPlaybackMarkdown";

/** Public meeting summary: short, full, tasks and (when shared) transcript tabs, opened by a share link. */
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
      className="mx-auto min-h-screen max-w-3xl space-y-4 p-4 md:p-8"
    >
      <header className="space-y-1 text-right">
        <h1 className="text-2xl font-bold">
          סיכום פגישה: {data.meeting_topic || "פגישה"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {[data.client_name, meetingDate].filter(Boolean).join(" · ")}
        </p>
      </header>

      <Tabs defaultValue={data.summary_short ? "short" : "full"} dir="rtl">
        <TabsList
          className={`grid w-full ${data.transcript ? "grid-cols-4" : "grid-cols-3"}`}
        >
          <TabsTrigger value="short">סיכום קצר</TabsTrigger>
          <TabsTrigger value="full">סיכום מלא</TabsTrigger>
          <TabsTrigger value="tasks">משימות ({openCount})</TabsTrigger>
          {data.transcript && (
            <TabsTrigger value="transcript">תמלול</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="short" className={SUMMARY_PROSE_CLASS}>
          <ReplyMarkdown>
            {data.summary_short
              ? stripPlaybackFromSummary(data.summary_short)
              : "אין סיכום קצר לפגישה הזו."}
          </ReplyMarkdown>
        </TabsContent>

        <TabsContent value="full" className={SUMMARY_PROSE_CLASS}>
          <ReplyMarkdown>
            {data.summary_md
              ? stripPlaybackFromSummary(data.summary_md)
              : "אין סיכום לפגישה הזו."}
          </ReplyMarkdown>
        </TabsContent>

        <TabsContent value="tasks" className="space-y-3">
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
        </TabsContent>
        {data.transcript && (
          <TabsContent
            value="transcript"
            className="whitespace-pre-wrap text-right text-sm leading-7"
          >
            {data.transcript}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
