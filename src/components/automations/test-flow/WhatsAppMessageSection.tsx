import { Loader2, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { LastMessageCard } from "./LastMessageCard";
import type { LastMessageData, TestTriggerConfig } from "./types";

interface WhatsAppMessageSectionProps {
  triggerConfig: TestTriggerConfig;
  message: LastMessageData | null;
  isFetching: boolean;
  onFetch: () => void;
}

/** WhatsApp triggers: pull the last matching message to run the test on. */
export function WhatsAppMessageSection({
  triggerConfig,
  message,
  isFetching,
  onFetch,
}: WhatsAppMessageSectionProps) {
  const sourceFilter = triggerConfig?.source_filter;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="font-medium">משוך הודעה אחרונה מהווטסאפ</Label>
        <Button
          variant="outline"
          size="sm"
          onClick={onFetch}
          disabled={isFetching}
        >
          {isFetching ? (
            <Loader2 className="h-4 w-4 ml-1 animate-spin" />
          ) : (
            <MessageSquare className="h-4 w-4 ml-1" />
          )}
          משוך הודעה
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {sourceFilter === "group" && (
          <Badge variant="secondary" className="text-xs">
            קבוצה ספציפית
          </Badge>
        )}
        {sourceFilter === "tagged_contact" && (
          <Badge variant="secondary" className="text-xs">
            איש קשר מתויג
          </Badge>
        )}
        {triggerConfig?.keyword && (
          <Badge variant="outline" className="text-xs">
            מילת מפתח: {triggerConfig.keyword}
          </Badge>
        )}
        {(!sourceFilter || sourceFilter === "all") && (
          <Badge variant="secondary" className="text-xs">
            כל ההודעות
          </Badge>
        )}
      </div>

      {message && <LastMessageCard message={message} />}

      <div className="relative flex items-center gap-2">
        <div className="flex-1 border-t" />
        <span className="text-xs text-muted-foreground px-2">או בחר לידים</span>
        <div className="flex-1 border-t" />
      </div>
    </div>
  );
}
