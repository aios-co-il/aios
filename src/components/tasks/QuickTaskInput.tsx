import { useRef } from "react";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { TaskSelfReminder } from "./TaskReminderField";
import { DateChips } from "./quick-input/DateChips";
import { PersonChips } from "./quick-input/PersonChips";
import { QuickTaskLinksPopover } from "./quick-input/QuickTaskLinksPopover";
import { RecurrenceTeamChips } from "./quick-input/RecurrenceTeamChips";
import { useCompactWidth } from "./quick-input/useCompactWidth";
import { useQuickTaskInput } from "./quick-input/useQuickTaskInput";
import type { QuickTaskInputProps } from "./quick-input/quickTaskTypes";

export type { QuickTaskPayload } from "./quick-input/quickTaskTypes";

const COMPACT_WIDTH = 420;

export function QuickTaskInput(props: QuickTaskInputProps) {
  const { disabled, clientsList, campaignersList } = props;
  const formRef = useRef<HTMLFormElement>(null);
  const compact = useCompactWidth(formRef, COMPACT_WIDTH);
  const model = useQuickTaskInput(props);
  const { form, canSetReminder } = model;
  const showClient = Boolean(clientsList);
  const showCampaigner = Boolean(campaignersList);

  const reminderBlock = canSetReminder ? (
    <TaskSelfReminder
      enabled={form.reminderEnabled}
      onEnabledChange={form.setReminderEnabled}
      value={form.reminderAt}
      onChange={form.setReminderAt}
      defaultTime={form.executionTime ?? undefined}
      inputClassName="h-8 text-xs"
      disabled={disabled}
    />
  ) : null;

  const showExtras =
    form.title.trim().length > 0 &&
    (showClient || showCampaigner || canSetReminder);

  return (
    <form
      ref={formRef}
      onSubmit={model.handleSubmit}
      className="space-y-1.5 min-w-0 overflow-hidden"
    >
      <div className="flex gap-1.5 min-w-0">
        <Input
          value={form.title}
          onChange={(e) => form.setTitle(e.target.value)}
          placeholder="משימה חדשה..."
          disabled={disabled}
          enterKeyHint="send"
          className="text-sm h-8 bg-background border-dashed flex-1 min-w-0"
        />
        <Button
          type="submit"
          size="icon"
          disabled={!form.title.trim() || disabled || model.reminderMissing}
          className="h-8 w-8 shrink-0 bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground shadow-sm shadow-primary/30 disabled:bg-primary/45 disabled:text-primary-foreground/90 disabled:opacity-100"
          aria-label="הוסף משימה"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
        </Button>
      </div>

      {showExtras && compact && (
        <QuickTaskLinksPopover
          model={model}
          showClient={showClient}
          showCampaigner={showCampaigner}
          reminder={reminderBlock}
          disabled={disabled}
        />
      )}

      {showExtras && !compact && (
        <div className="space-y-2 rounded-md border border-dashed border-border/70 bg-muted/20 p-2 min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <DateChips model={model} disabled={disabled} />
            <RecurrenceTeamChips model={model} showTeam={showCampaigner} />
            <PersonChips
              model={model}
              showClient={showClient}
              showCampaigner={showCampaigner}
            />
          </div>
          {reminderBlock}
        </div>
      )}
    </form>
  );
}
