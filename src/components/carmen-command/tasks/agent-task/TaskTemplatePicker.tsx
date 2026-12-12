import { Button } from "@/components/ui/button";
import { TASK_TEMPLATES, scheduleFromCron } from "@/lib/taskSchedulePresets";
import type { AgentTaskFormState } from "./useAgentTaskForm";

/** Quick-start buttons that fill the form from a task template. */
export function TaskTemplatePicker({ form }: { form: AgentTaskFormState }) {
  const { template, setTitle, setPrompt, setWhen, setRec, setMode, isNew } =
    form;

  return (
    <>
      {isNew && !template && (
        <div className="flex flex-wrap gap-1.5">
          <span className="w-full text-xs text-muted-foreground">
            התחלה מהירה:
          </span>
          {TASK_TEMPLATES.map((t) => (
            <Button
              key={t.key}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setTitle(t.title);
                setPrompt(t.prompt);
                setWhen("recurring");
                setRec(scheduleFromCron(t.cron));
                setMode(t.mode ?? "none");
              }}
            >
              {t.title}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}
