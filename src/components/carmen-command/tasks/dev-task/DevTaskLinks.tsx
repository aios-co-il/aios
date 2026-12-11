import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DevTask } from "@/lib/devTasks";

/** Links to a dev task's pull request and agent session, when it has them. */
export function DevTaskLinks({ task }: { task: DevTask }) {
  return (
    <div className="flex flex-wrap gap-2">
      {task.pr_url && (
        <Button asChild variant="outline" size="sm">
          <a href={task.pr_url} target="_blank" rel="noopener noreferrer">
            PR <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </Button>
      )}
      {task.cursor_session_url && (
        <Button asChild variant="outline" size="sm">
          <a
            href={task.cursor_session_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            סשן <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </Button>
      )}
    </div>
  );
}
