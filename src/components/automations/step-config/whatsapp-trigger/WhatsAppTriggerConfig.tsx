import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TriggerAllowedPhones } from "./TriggerAllowedPhones";
import { TriggerConnectionSelect } from "./TriggerConnectionSelect";
import { TriggerGroupChecklist } from "./TriggerGroupChecklist";
import { TriggerGroupSelect } from "./TriggerGroupSelect";
import { TriggerKeywordMatch } from "./TriggerKeywordMatch";
import { TriggerSourceFilterSelect } from "./TriggerSourceFilterSelect";
import { TriggerTagSelect } from "./TriggerTagSelect";
import type { TriggerConfigChange, WhatsAppTriggerSettings } from "./types";
import {
  useTriggerGreenApiIntegrations,
  useTriggerGroups,
  useTriggerTags,
} from "./useTriggerSources";

/** Settings of a flow trigger on incoming WhatsApp messages: source, keywords, connection. */
export function WhatsAppTriggerConfig({
  tenantId,
  configuration,
  onConfigChange,
}: {
  tenantId: string | undefined;
  configuration: WhatsAppTriggerSettings;
  onConfigChange: TriggerConfigChange;
}) {
  const sourceFilter = configuration?.source_filter || "all";
  const { data: groups } = useTriggerGroups(tenantId);
  const { data: tags } = useTriggerTags(tenantId);
  const { data: integrations } = useTriggerGreenApiIntegrations(tenantId);

  return (
    <div className="space-y-4">
      <TriggerSourceFilterSelect
        value={sourceFilter}
        onChange={(v) => onConfigChange("source_filter", v)}
      />
      {sourceFilter === "group" && (
        <TriggerGroupSelect
          groups={groups}
          value={configuration?.group_id || ""}
          onChange={(v) => onConfigChange("group_id", v)}
        />
      )}
      {sourceFilter === "multiple_groups" && (
        <TriggerGroupChecklist
          label="בחר קבוצות"
          groups={groups}
          selectedIds={configuration?.selected_group_ids}
          countSuffix="קבוצות נבחרו"
          onChange={(ids) => onConfigChange("selected_group_ids", ids)}
        />
      )}
      {sourceFilter === "all_groups_except" && (
        <TriggerGroupChecklist
          label="קבוצות להחרגה"
          groups={groups}
          selectedIds={configuration?.excluded_group_ids}
          countSuffix="קבוצות מוחרגות"
          onChange={(ids) => onConfigChange("excluded_group_ids", ids)}
        />
      )}
      {sourceFilter === "tagged_contact" && (
        <TriggerTagSelect
          tags={tags}
          value={configuration?.tag_id || ""}
          onChange={(v) => onConfigChange("tag_id", v)}
        />
      )}
      {sourceFilter === "specific_phones" && (
        <TriggerAllowedPhones
          value={configuration?.allowed_phones}
          onChange={(phones) => onConfigChange("allowed_phones", phones)}
        />
      )}
      <div className="space-y-2">
        <Label className="text-right block">מילות מפתח (אופציונלי)</Label>
        <Input
          value={configuration?.keyword || ""}
          onChange={(e) => onConfigChange("keyword", e.target.value)}
          placeholder="מילה1, מילה2, מילה3..."
          className="text-right"
        />
        <p className="text-xs text-muted-foreground text-right">
          הפרד בפסיקים — מספיק שההודעה תכיל אחת מהמילים כדי להפעיל את האוטומציה
        </p>
      </div>
      {(configuration?.keyword ||
        configuration?.keyword_match === "addressed") && (
        <TriggerKeywordMatch
          match={configuration.keyword_match}
          mentionPhones={configuration.mention_phones}
          onConfigChange={onConfigChange}
        />
      )}
      {integrations && integrations.length > 1 && (
        <TriggerConnectionSelect
          integrations={integrations}
          value={configuration?.connection_user_id}
          onChange={(v) => onConfigChange("connection_user_id", v)}
        />
      )}
    </div>
  );
}
