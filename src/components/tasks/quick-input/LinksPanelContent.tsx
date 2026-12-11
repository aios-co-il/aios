import { TaskRecurrenceFields } from "../TaskRecurrenceFields";
import { BackRow } from "./LinksMenuRows";
import { OptionCommand, TeamCommand } from "./OptionCommand";
import { ExecutionCalendar, TargetCalendar } from "./QuickTaskCalendars";
import type { QuickTaskInputModel } from "./useQuickTaskInput";

interface LinksPanelContentProps {
  model: QuickTaskInputModel;
  showClient: boolean;
  showCampaigner: boolean;
  disabled?: boolean;
}

const PANEL_TITLES = {
  client: "לקוח",
  campaigner: "קמפיינר",
  execution: "תאריך ביצוע",
  target: "תאריך יעד",
  recurrence: "משימה חוזרת",
  team: "אנשים נוספים",
} as const;

/** The open panel of the compact menu, with a way back. */
export function LinksPanelContent({
  model,
  showClient,
  showCampaigner,
  disabled,
}: LinksPanelContentProps) {
  const { form } = model;
  const panel = form.linksPanel;
  if (panel === "menu") {
    return null;
  }
  if (
    (panel === "client" && !showClient) ||
    ((panel === "campaigner" || panel === "team") && !showCampaigner)
  ) {
    return null;
  }
  function back() {
    form.setLinksPanel("menu");
  }
  return (
    <div className="space-y-2">
      <BackRow label={PANEL_TITLES[panel]} onBack={back} />
      {panel === "client" && (
        <OptionCommand
          placeholder="חיפוש לקוח..."
          noneLabel="ללא לקוח"
          search={form.clientSearch}
          onSearch={form.setClientSearch}
          selectedId={form.clientId}
          items={model.filteredClients}
          onSelect={(id) => {
            form.setClientId(id);
            back();
          }}
        />
      )}
      {panel === "campaigner" && (
        <OptionCommand
          placeholder="חיפוש קמפיינר..."
          noneLabel="ללא קמפיינר"
          search={form.campaignerSearch}
          onSearch={form.setCampaignerSearch}
          selectedId={model.effectiveCampaignerId}
          items={model.filteredCampaigners}
          onSelect={(id) => {
            form.setCampaignerId(id);
            back();
          }}
        />
      )}
      {panel === "execution" && (
        <ExecutionCalendar
          date={form.executionDate}
          time={form.executionTime}
          disabled={disabled}
          onDate={form.setExecutionDate}
          onTime={form.setExecutionTime}
        />
      )}
      {panel === "target" && (
        <TargetCalendar date={form.targetDate} onDate={form.setTargetDate} />
      )}
      {panel === "recurrence" && (
        <TaskRecurrenceFields
          compact
          value={form.recurrence}
          onChange={form.setRecurrence}
        />
      )}
      {panel === "team" && (
        <TeamCommand
          search={form.teamSearch}
          onSearch={form.setTeamSearch}
          items={model.teamOptions}
          selectedIds={form.collaboratorIds}
          onToggle={form.toggleCollaborator}
        />
      )}
    </div>
  );
}
