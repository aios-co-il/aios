import AgencyPicker from "./AgencyPicker";
import LeadTagPicker from "./LeadTagPicker";
import { LEAD_ACTIONS, type LeadActionType } from "./leadActions";

interface Props {
  tenantId: string | undefined;
  actionType: LeadActionType;
  configuration: Record<string, unknown> | undefined;
  onConfigChange: (key: string, value: unknown) => void;
}

/** Configuration for the lead actions: tags to attach or agency to assign. */
export default function LeadActionConfig({
  tenantId,
  actionType,
  configuration,
  onConfigChange,
}: Props) {
  return (
    <div className="space-y-4" dir="rtl">
      <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 text-right">
        <p className="text-xs text-blue-700">{LEAD_ACTIONS[actionType].hint}</p>
      </div>

      {actionType === "add_lead_tag" ? (
        <LeadTagPicker
          tenantId={tenantId}
          value={stringList(configuration?.tag_ids)}
          onChange={(ids) => onConfigChange("tag_ids", ids)}
        />
      ) : (
        <AgencyPicker
          value={
            typeof configuration?.agency_id === "string"
              ? configuration.agency_id
              : ""
          }
          onChange={(id) => onConfigChange("agency_id", id)}
        />
      )}
    </div>
  );
}

/** The string entries of a stored list value. */
function stringList(value: unknown): Array<string> {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
}
