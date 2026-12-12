import { ChevronLeft, HeartPulse } from "lucide-react";

/** The entry to Carmen's heartbeat and campaign pulse settings. */
export function HeartbeatLink({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-3 rounded-lg border border-dashed p-3 text-right hover:bg-muted"
    >
      <HeartPulse className="h-5 w-5 shrink-0 text-rose-500" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">
          הדופק של כרמן ובדיקות דופק לקמפיינים
        </span>
        <span className="block text-xs text-muted-foreground">
          כל כמה זמן כרמן בודקת, שעות פעילות, למי נשלחת בדיקת הדופק וחוקי התראה
        </span>
      </span>
      <ChevronLeft className="h-4 w-4 text-muted-foreground" />
    </button>
  );
}
