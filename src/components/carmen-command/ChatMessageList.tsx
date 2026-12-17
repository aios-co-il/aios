/**
 * The chat's messages and the reply still streaming. A project's reply shows with its own
 * symbol and name, and Carmen's line handing a message to it shows as "<label> עונה…" until
 * the answer arrives (aios#1624).
 */
import type { RefObject } from "react";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { CarmenAvatar } from "@/components/carmen/CarmenAvatar";
import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import type { CommandCenterAttachment } from "@/lib/commandCenterAttachments";
import { hidePartialQuickReplies } from "@/lib/quickReplies";
import { handOffView, type ProjectVoice } from "@/lib/projectChat";
import { sentLineProject } from "../../../supabase/functions/_shared/project-routes/hand-off-line.ts";
import { ChatMessageRow } from "./ChatMessageRow";
import { ProjectTyping } from "./ProjectVoice";

/** One message as the list shows it. */
export interface ListedMessage {
  id?: string;
  role: "user" | "assistant" | "tool_call";
  content?: string;
  attachments?: Array<CommandCenterAttachment>;
  tool?: string;
  speaker?: string;
  channel?: string;
  /** The Claude project that wrote this reply; unset for Carmen's own. */
  project?: ProjectVoice;
}

interface ChatMessageListProps {
  messages: ReadonlyArray<ListedMessage>;
  /** Points at the latest reply, so it scrolls into view from its start. */
  answerRef: RefObject<HTMLDivElement>;
  /** The reply whose quick answers can be tapped. */
  lastAnswerIndex: number;
  streamingText: string;
  streamSprite: string;
  /** Sends a tapped answer; unset while the chat is busy. */
  onQuickReply?: (text: string) => void;
}

export function ChatMessageList({
  messages,
  answerRef,
  lastAnswerIndex,
  streamingText,
  streamSprite,
  onQuickReply,
}: ChatMessageListProps) {
  const identity = useCarmenIdentity();
  const streamedHandOff = sentLineProject(streamingText);
  function latestRef(i: number) {
    return !streamingText && i === messages.length - 1 ? answerRef : undefined;
  }
  return (
    <>
      {messages.map((m, i) => {
        const handOff = handOffView(messages, i);
        if (handOff?.state === "hidden") {
          return null;
        }
        if (handOff) {
          return (
            <ProjectTyping
              key={m.id || i}
              project={handOff.project}
              rowRef={latestRef(i)}
            />
          );
        }
        return (
          <ChatMessageRow
            key={m.id || i}
            rowRef={m.role === "assistant" ? latestRef(i) : undefined}
            role={m.role}
            content={m.content}
            attachments={m.attachments}
            speaker={m.speaker}
            channel={m.channel}
            tool={m.tool}
            project={m.role === "assistant" ? m.project : undefined}
            onQuickReply={i === lastAnswerIndex ? onQuickReply : undefined}
          />
        );
      })}
      {streamedHandOff && (
        <ProjectTyping project={streamedHandOff} rowRef={answerRef} />
      )}
      {streamingText && !streamedHandOff && (
        <div ref={answerRef} className="cc-msg-row is-agent">
          {streamSprite === CARMEN_CHARACTER ? (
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
              style={{ backgroundImage: `url(${streamSprite})` }}
              aria-hidden
            />
          )}
          <div className="cc-msg-bubble">
            <div className="cc-md prose dark:prose-invert prose-sm max-w-none [&_p]:my-1">
              {hidePartialQuickReplies(streamingText)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
