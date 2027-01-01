import { useLayoutEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { ReplyMarkdown } from "@/components/ReplyMarkdown/ReplyMarkdown";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/formatDateTime";
import { projectOf, withoutProjectHeader } from "@/lib/projectChat";
import {
  type ThreadMessage,
  type ThreadPart,
  threadParts,
} from "./projectThread";
import { type ThreadWith, useProjectThread } from "./useProjectThread";

const FIRST_PAGE = 60;
/** The most the server returns in one read. */
const MOST = 200;

/** The thread itself, opened at its end, where things stopped. */
export function ProjectThreadMessages({
  talksTo,
  label,
}: {
  talksTo: ThreadWith;
  label: string;
}) {
  const [limit, setLimit] = useState(FIRST_PAGE);
  const { data, error, isPending } = useProjectThread(talksTo, limit);
  const listRef = useRef<HTMLDivElement>(null);
  const newestId = data?.[0]?.id;

  // A new message shows at once; older ones loaded above it leave the place as it is.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && newestId) {
      list.scrollTop = list.scrollHeight;
    }
  }, [newestId]);

  if (isPending) {
    return <Loader2 className="mx-auto mt-8 h-5 w-5 animate-spin" />;
  }
  if (!data) {
    console.error("[project-thread] reading failed", error);
    return (
      <p role="alert" className="text-sm text-destructive">
        לא הצלחתי לטעון את השיחה. אנסה שוב בעוד רגע.
      </p>
    );
  }
  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">עוד אין כאן הודעות.</p>;
  }

  return (
    <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto pe-1">
      {limit < MOST && data.length >= limit && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={() => setLimit(MOST)}
        >
          הודעות קודמות
        </Button>
      )}
      {threadParts(data).map((part) => (
        <PartView key={part.id} part={part} label={label} />
      ))}
    </div>
  );
}

function PartView({ part, label }: { part: ThreadPart; label: string }) {
  return (
    <section
      aria-label={`${part.place}, ${formatDateTime(part.startedAt)}`}
      className="mb-4 space-y-2"
    >
      <p className="text-center text-xs text-muted-foreground">
        {part.place} · {formatDateTime(part.startedAt)}
      </p>
      {part.messages.map((message) => (
        <MessageView key={message.id} message={message} label={label} />
      ))}
    </section>
  );
}

function MessageView({
  message,
  label,
}: {
  message: ThreadMessage;
  label: string;
}) {
  const mine = message.role === "user";
  const text = mine
    ? message.content
    : withoutProjectHeader(
        message.content,
        projectOf({ project_label: label }, message.content),
      );

  return (
    <div
      className={`prose prose-sm w-fit max-w-[85%] break-words rounded-2xl px-3 py-2 dark:prose-invert [&_p]:my-1 ${
        mine ? "bg-primary/10" : "ms-auto bg-muted"
      }`}
    >
      <ReplyMarkdown>{text ?? ""}</ReplyMarkdown>
    </div>
  );
}
