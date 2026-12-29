import { workshopToolLabel } from "@/lib/workshopBridge";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { CarmenAvatar } from "@/components/carmen/CarmenAvatar";
import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import { ReplyMarkdown } from "@/components/ReplyMarkdown/ReplyMarkdown";
import { Image as ImageIcon, Wrench } from "lucide-react";
import { spriteForMessage } from "@/lib/agentSeats";
import type { CommandCenterAttachment } from "@/lib/commandCenterAttachments";
import type { Ref } from "react";
import { parseQuickReplies } from "@/lib/quickReplies";
import { QuickReplies } from "./QuickReplies";
import { AttachmentStrip } from "./AttachmentStrip";
import { type ProjectVoice, withoutProjectHeader } from "@/lib/projectChat";
import { ProjectAvatar } from "./ProjectVoice";

interface ChatMessageRowProps {
  role: "user" | "assistant" | "tool_call";
  content?: string;
  attachments?: Array<CommandCenterAttachment>;
  speaker?: string | null;
  channel?: string | null;
  tool?: string;
  /** Sends a tapped answer; set only on the latest reply while Carmen is waiting. */
  onQuickReply?: (text: string) => void;
  /** Ref to the row element, used to scroll a reply into view from its start. */
  rowRef?: Ref<HTMLDivElement>;
  /** The Claude project that wrote this reply: its symbol and name replace Carmen's, unless it is her. */
  project?: ProjectVoice;
}

export function ChatMessageRow({
  role,
  content,
  attachments,
  speaker,
  channel,
  tool,
  onQuickReply,
  rowRef,
  project,
}: ChatMessageRowProps) {
  const identity = useCarmenIdentity();
  if (role === "tool_call") {
    return (
      <p className="flex items-center justify-center gap-1.5 py-1 text-xs text-[var(--cc-text-dim)]">
        <Wrench className="h-3 w-3 shrink-0" />
        {workshopToolLabel(tool)}
      </p>
    );
  }

  const isUser = role === "user";
  const sprite = spriteForMessage({ role, speaker, channel });
  const hasAttachments = !!attachments?.length;
  const text = withoutProjectHeader(content, project) ?? "";
  const quick = isUser ? { text, groups: [] } : parseQuickReplies(text);

  return (
    <div
      ref={rowRef}
      className={`cc-msg-row${isUser ? " is-user" : " is-agent"}`}
    >
      {!isUser &&
        (project ? (
          <ProjectAvatar project={project} />
        ) : sprite === CARMEN_CHARACTER ? (
          <CarmenAvatar
            skin={identity.activeSkin}
            image={identity.image}
            name={identity.name}
            custom={identity.custom}
            signedStorage={identity.portraitSignedStorage}
          />
        ) : (
          <span
            className="cc-msg-avatar"
            style={{ backgroundImage: `url(${sprite})` }}
            aria-hidden
          />
        ))}
      <div className={`cc-msg-bubble${isUser ? " is-user" : ""}`}>
        {project && project.label !== identity.name && (
          <p className="text-xs font-semibold text-[var(--cc-text-dim)]">
            {project.label}
          </p>
        )}
        {(content || !hasAttachments) && (
          <div className="cc-md prose dark:prose-invert prose-sm max-w-none [&_p]:my-1">
            <ReplyMarkdown>{quick.text}</ReplyMarkdown>
          </div>
        )}
        {quick.groups.length > 0 && (
          <QuickReplies groups={quick.groups} onAnswer={onQuickReply} />
        )}
        {hasAttachments && <AttachmentStrip attachments={attachments!} />}
        {hasAttachments && !content && (
          <p className="mt-1 flex items-center gap-1 text-xs text-[var(--cc-text-dim)]">
            <ImageIcon className="h-3 w-3" />
            {attachments!.length} קבצים
          </p>
        )}
      </div>
      {isUser && (
        <span className="cc-msg-avatar is-user" aria-hidden>
          אתה
        </span>
      )}
    </div>
  );
}
