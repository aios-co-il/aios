import { useState } from "react";
import { Facebook } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LEAD_SOURCE_OPTIONS } from "../../stepConfigOptions";
import { FacebookFormSelectionDialog } from "../facebook-form/FacebookFormSelectionDialog";
import { ConnectedFormCard } from "./ConnectedFormCard";
import { RoutingClientSelect } from "./RoutingClientSelect";
import type { LeadSourceConfigChange, LeadSourceSettings } from "./types";

/** Settings of the new-lead trigger: any lead, or the leads of one Facebook form. */
export function LeadSourceConfig({
  tenantId,
  leadSource,
  configuration,
  onConfigChange,
  onBulkConfigChange,
}: {
  tenantId: string | undefined;
  leadSource: string;
  configuration: LeadSourceSettings;
  onConfigChange: LeadSourceConfigChange;
  onBulkConfigChange: (updates: Record<string, unknown>) => void;
}) {
  const [showFbDialog, setShowFbDialog] = useState(false);
  const isFacebookForm = leadSource === "facebook_form";
  const hasSelection =
    configuration?.facebook_form_id && configuration?.facebook_page_name;

  return (
    <>
      <div className="space-y-2">
        <Label className="text-right block">מקור הליד</Label>
        <Select
          value={leadSource}
          onValueChange={(v) => {
            onConfigChange("lead_source", v);
            if (v === "facebook_form") {
              setShowFbDialog(true);
            }
          }}
        >
          <SelectTrigger className="text-right">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LEAD_SOURCE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {isFacebookForm && hasSelection && (
        <ConnectedFormCard
          tenantId={tenantId}
          configuration={configuration}
          onConfigChange={onConfigChange}
          onSwitchForm={() => setShowFbDialog(true)}
        />
      )}
      {isFacebookForm && (
        <RoutingClientSelect
          tenantId={tenantId}
          value={configuration?.client_id}
          onChange={(v) => onConfigChange("client_id", v)}
        />
      )}
      {isFacebookForm && !hasSelection && (
        <Button
          variant="outline"
          className="w-full gap-2"
          onClick={() => setShowFbDialog(true)}
        >
          <Facebook className="h-4 w-4" />
          בחר טופס ליד מפייסבוק
        </Button>
      )}
      <FacebookFormSelectionDialog
        open={showFbDialog}
        onClose={() => setShowFbDialog(false)}
        tenantId={tenantId}
        configuration={configuration}
        onSave={(selected) => {
          onBulkConfigChange({
            facebook_integration_id: selected.integrationId,
            facebook_page_id: selected.pageId,
            facebook_page_name: selected.pageName,
            facebook_form_id: selected.formId,
            facebook_form_name: selected.formName,
            facebook_form_fields: selected.formFields || [],
          });
          setShowFbDialog(false);
          // No CRM form mapping or lead sync here: a trigger only starts the
          // flow. The webhook and the cron's flow pass deliver these leads, and
          // a CRM lead is created only by a create_lead step.
        }}
      />
    </>
  );
}
