import { MessageSquare, Phone, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { LastMessageData } from "./types";

/** The pulled WhatsApp message: sender, phone, group, text and time. */
export function LastMessageCard({ message }: { message: LastMessageData }) {
  return (
    <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
      <p className="text-sm font-medium text-muted-foreground">הודעה שנמשכה:</p>
      <div className="space-y-1.5 text-sm">
        <div className="flex items-center gap-1.5">
          <User className="h-3.5 w-3.5 text-muted-foreground" />
          <span>{message.sender_name}</span>
          <Badge variant="outline" className="text-xs mr-1">
            {message.direction === "inbound" ? "נכנסת" : "יוצאת"}
          </Badge>
        </div>
        {message.sender_phone && (
          <div className="flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5 text-muted-foreground" />
            <span dir="ltr">{message.sender_phone}</span>
          </div>
        )}
        {message.group_name && (
          <div className="flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
            <span>{message.group_name}</span>
          </div>
        )}
        <div className="rounded bg-background p-2 text-xs border mt-1">
          {message.message_text?.substring(0, 200)}
          {message.message_text?.length > 200 ? "..." : ""}
        </div>
        <p className="text-xs text-muted-foreground">
          {message.created_at &&
            new Date(message.created_at).toLocaleString("he-IL")}
        </p>
      </div>
    </div>
  );
}
