import { useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { ReplyMarkdown } from "@/components/ReplyMarkdown/ReplyMarkdown";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SUMMARY_PROSE_CLASS } from "@/components/recordings/SummaryViewerDialog";
import { AddTaskForm } from "@/components/SharedMeetingSummary/AddTaskForm";
import { SharedTaskList } from "@/components/SharedMeetingSummary/SharedTaskList";
import {
  useSharedMeetingSummary,
  useSharedTaskAction,
} from "@/components/SharedMeetingSummary/useSharedMeetingSummary";
import { whatsAppTextToMarkdown } from "@/components/SharedMeetingSummary/whatsAppTextToMarkdown";
import { stripPlaybackFromSummary } from "@/lib/summaryPlaybackMarkdown";
import { cn } from "@/lib/utils";

const CARD_CLASS = "rounded-2xl p-5";
/** Four tabs fit a phone only with the side padding cut down. */
const TAB_CLASS = "flex-1 px-1 sm:px-3";

/**
 * Public meeting summary, opened by a share link without signing in: short, full, tasks and (when
 * shared) transcript tabs, each on a card like a shared dashboard.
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

      <Tabs defaultValue={data.summary_short ? "short" : "full"} dir="rtl">
        <TabsList className="flex w-full">
          {data.summary_short && (
            <TabsTrigger value="short" className={TAB_CLASS}>
              סיכום קצר
            </TabsTrigger>
          )}
          <TabsTrigger value="full" className={TAB_CLASS}>
            סיכום מלא
          </TabsTrigger>
          <TabsTrigger value="tasks" className={TAB_CLASS}>
            משימות ({openCount})
          </TabsTrigger>
          {data.transcript && (
            <TabsTrigger value="transcript" className={TAB_CLASS}>
              תמלול
            </TabsTrigger>
          )}
        </TabsList>

        {data.summary_short && (
          <TabsContent value="short">
            <SummaryCard text={data.summary_short} />
          </TabsContent>
        )}

        <TabsContent value="full">
          <SummaryCard text={data.summary_md || "אין סיכום לפגישה הזו."} />
        </TabsContent>

        <TabsContent value="tasks">
          <Card className={cn(CARD_CLASS, "space-y-3")}>
            <SharedTaskList
              tasks={data.tasks}
              pending={taskAction.isPending}
              onToggle={(taskId, done) =>
                taskAction.mutate({ action: "set_done", task_id: taskId, done })
              }
            />
            <AddTaskForm
              pending={taskAction.isPending}
              onAdd={(task) =>
                taskAction.mutate({ action: "add_task", ...task })
              }
            />
          </Card>
        </TabsContent>

        {data.transcript && (
          <TabsContent value="transcript">
            <Card
              className={cn(
                CARD_CLASS,
                "whitespace-pre-wrap text-right text-sm leading-7",
              )}
            >
              {data.transcript}
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

/** One summary on a card, rendered from the stored Markdown or WhatsApp-style text. */
function SummaryCard({ text }: { text: string }) {
  return (
    <Card className={cn(CARD_CLASS, SUMMARY_PROSE_CLASS)}>
      <ReplyMarkdown>
        {whatsAppTextToMarkdown(stripPlaybackFromSummary(text))}
      </ReplyMarkdown>
    </Card>
  );
}
