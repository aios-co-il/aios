import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TaskAgentSection } from "./agent-task/TaskAgentSection";
import { TaskEditorActions } from "./agent-task/TaskEditorActions";
import { TaskRunInfo } from "./agent-task/TaskRunInfo";
import { TaskTemplatePicker } from "./agent-task/TaskTemplatePicker";
import { TaskWhenSection } from "./agent-task/TaskWhenSection";
import { useAgentTaskForm } from "./agent-task/useAgentTaskForm";
import { useAgentTaskSave } from "./agent-task/useAgentTaskSave";

/** Creates or edits one Carmen task (`agent_tasks`): what, when, who, and run now. */
export function AgentTaskEditor({
  tenantId,
  taskId,
  templateKey,
  defaultRecurring,
  onDone,
}: {
  tenantId: string | null;
  taskId: string | null;
  templateKey?: string | null;
  defaultRecurring?: boolean;
  onDone: () => void;
}) {
  const form = useAgentTaskForm({
    tenantId,
    taskId,
    templateKey,
    defaultRecurring,
  });
  const { save, remove } = useAgentTaskSave({ tenantId, taskId, form, onDone });
  const {
    task,
    isLoading,
    title,
    setTitle,
    prompt,
    setPrompt,
    enabled,
    setEnabled,
  } = form;

  if (taskId && isLoading) {
    return <p className="text-sm text-muted-foreground">טוען…</p>;
  }
  if (taskId && !task) {
    return <p className="text-sm text-muted-foreground">המשימה לא נמצאה.</p>;
  }

  return (
    <div className="space-y-4" dir="rtl">
      <TaskTemplatePicker form={form} />

      <div className="space-y-1.5">
        <Label htmlFor="task-title">כותרת</Label>
        <Input
          id="task-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="למשל: בדיקת דופק בוקר"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="task-prompt">מה לעשות (ההנחיה לסוכן)</Label>
        <Textarea
          id="task-prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={5}
          placeholder="תארו את המשימה כמו שהייתם מבקשים מכרמן בצ׳אט"
        />
      </div>

      <TaskWhenSection form={form} />

      <TaskAgentSection form={form} />

      <div className="flex items-center justify-between rounded-lg border p-3">
        <div>
          <p className="text-sm font-medium">פעילה</p>
          <p className="text-xs text-muted-foreground">
            משימה מושהית לא רצה עד שמפעילים אותה שוב (בלי השלמת ריצות שפוספסו).
          </p>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} />
      </div>

      <TaskRunInfo form={form} />

      <TaskEditorActions
        form={form}
        save={save}
        remove={remove}
        onDone={onDone}
      />
    </div>
  );
}
