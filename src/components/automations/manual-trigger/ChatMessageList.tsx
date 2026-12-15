import type { RefObject } from "react";
import { Bot, Loader2, User } from "lucide-react";
import type { ChatMessage } from "./useManualTrigger";

interface ChatMessageListProps {
  messages: Array<ChatMessage>;
  isRunning: boolean;
  scrollRef: RefObject<HTMLDivElement>;
}

function MessageBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex gap-2 ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-secondary text-secondary-foreground"
        }`}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>
      <div
        dir="rtl"
        className={`rounded-lg px-3 py-2 max-w-[80%] text-sm whitespace-pre-wrap text-right ${
          isUser ? "bg-primary text-primary-foreground" : "bg-card border"
        }`}
      >
        {msg.content}
      </div>
    </div>
  );
}

/** The chat area: a hint when empty, the messages, and a spinner while running. */
export function ChatMessageList({
  messages,
  isRunning,
  scrollRef,
}: ChatMessageListProps) {
  return (
    <div
      ref={scrollRef}
      className="flex-1 min-h-[300px] max-h-[400px] overflow-y-auto space-y-3 p-3 rounded-lg border bg-muted/20"
    >
      {messages.length === 0 && (
        <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
          <Bot className="h-5 w-5 ml-2 opacity-50" />
          כתוב פקודה כדי להתחיל...
        </div>
      )}
      {messages.map((msg, i) => (
        <MessageBubble key={i} msg={msg} />
      ))}
      {isRunning && (
        <div className="flex gap-2">
          <div className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center bg-secondary text-secondary-foreground">
            <Bot className="h-4 w-4" />
          </div>
          <div className="rounded-lg px-3 py-2 bg-card border text-sm">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        </div>
      )}
    </div>
  );
}
