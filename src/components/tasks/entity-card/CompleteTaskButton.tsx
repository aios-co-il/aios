/** The card's bottom button: finish the task, or reopen a finished one. */
import { CheckCircle2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CompleteTaskButton(props: {
  isCompleted: boolean;
  compact?: boolean;
  onToggleComplete: (completed: boolean) => void;
}) {
  const { isCompleted, compact } = props;
  const iconClass = cn(compact ? "h-3 w-3 mr-1" : "h-4 w-4 mr-2");
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className={cn("w-full mt-2", compact && "h-7 text-xs")}
      onClick={(event) => {
        event.stopPropagation();
        props.onToggleComplete(!isCompleted);
      }}
    >
      {isCompleted ? (
        <>
          <Circle className={iconClass} />
          פתח שוב
        </>
      ) : (
        <>
          <CheckCircle2 className={iconClass} />
          {compact ? "סיים" : "סיים משימה"}
        </>
      )}
    </Button>
  );
}
