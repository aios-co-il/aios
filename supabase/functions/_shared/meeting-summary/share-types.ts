// Response contract of public-meeting-summary; the shared summary page imports it.

/** One meeting task as the share page shows it. */
export interface SharedMeetingTask {
  id: string;
  title: string;
  owner: string | null;
  due_date: string | null;
  due_text: string | null;
  source: "summary" | "link" | "app";
  done: boolean;
}

/** GET answer: the meeting, both summaries, the transcript if shared, and its tasks. */
export interface SharedMeetingSummary {
  meeting_topic: string | null;
  start_time: string | null;
  client_name: string | null;
  summary_short: string | null;
  summary_md: string | null;
  /** Only when the share link was made with the transcript turned on. */
  transcript: string | null;
  tasks: Array<SharedMeetingTask>;
}

/** POST body: add a task, or mark one done or open again. */
export type SharedTaskAction =
  | {
      action: "add_task";
      title: string;
      owner: string | null;
      due_date: string | null;
    }
  | { action: "set_done"; task_id: string; done: boolean };
