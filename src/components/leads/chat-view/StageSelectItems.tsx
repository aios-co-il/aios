import { SelectItem } from "@/components/ui/select";
import type { ChatViewStage, ChatViewStatus } from "./types";

/** One colored option per pipeline stage. */
export function StageSelectItems({ stages }: { stages: Array<ChatViewStage> }) {
  return (
    <>
      {stages.map((stage) => (
        <SelectItem
          key={stage.id}
          value={stage.id}
          style={{ backgroundColor: stage.hexColor, color: "#fff" }}
        >
          {stage.label}
        </SelectItem>
      ))}
    </>
  );
}

/** One colored option per response status. */
export function StatusSelectItems({
  statuses,
}: {
  statuses: Array<ChatViewStatus>;
}) {
  return (
    <>
      {statuses.map((s) => (
        <SelectItem
          key={s.status_key}
          value={s.status_key}
          style={{ backgroundColor: s.color, color: "#fff" }}
        >
          {s.label}
        </SelectItem>
      ))}
    </>
  );
}
