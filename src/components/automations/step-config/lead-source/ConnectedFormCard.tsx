import { CheckCircle2, Facebook } from "lucide-react";
import { FacebookDeliveryModeSection } from "@/components/automations/FacebookDeliveryModeSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormFieldsPopover } from "./FormFieldsPopover";
import { PulledLeadViewer } from "./PulledLeadViewer";
import { PullLeadsControls } from "./PullLeadsControls";
import type { LeadSourceConfigChange, LeadSourceSettings } from "./types";
import { usePullFacebookLeads } from "./usePullFacebookLeads";

/** The connected Facebook form: its page and form, fields, delivery, sync date and a lead preview. */
export function ConnectedFormCard({
  tenantId,
  configuration,
  onConfigChange,
  onSwitchForm,
}: {
  tenantId: string | undefined;
  configuration: LeadSourceSettings;
  onConfigChange: LeadSourceConfigChange;
  onSwitchForm: () => void;
}) {
  const pull = usePullFacebookLeads(tenantId, configuration);
  const fields = configuration?.facebook_form_fields;
  return (
    <div className="rounded-lg border bg-muted/50 p-3 space-y-3">
      <div className="flex items-center justify-between">
        <CheckCircle2 className="h-4 w-4 text-green-500" />
        <span className="text-sm font-medium">טופס מחובר</span>
      </div>
      <div className="text-right space-y-1">
        <p className="text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">עמוד:</span>{" "}
          {configuration?.facebook_page_name || configuration?.facebook_page_id}
        </p>
        <p className="text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">טופס:</span>{" "}
          {configuration?.facebook_form_name || configuration?.facebook_form_id}
        </p>
      </div>
      {fields && Array.isArray(fields) && fields.length > 0 && (
        <FormFieldsPopover fields={fields} />
      )}
      <FacebookDeliveryModeSection
        integrationId={configuration?.facebook_integration_id}
        pageId={configuration?.facebook_page_id}
        pageName={configuration?.facebook_page_name}
        tenantId={tenantId}
      />
      <div className="space-y-1">
        <Label className="text-right block text-xs">
          משוך לידים החל מתאריך (אופציונלי)
        </Label>
        <Input
          type="date"
          value={configuration?.sync_since_date || ""}
          onChange={(e) =>
            onConfigChange("sync_since_date", e.target.value || null)
          }
          className="text-right text-sm"
        />
        <p className="text-[10px] text-muted-foreground text-right">
          אם ריק — ימשוך רק מרגע ההפעלה
        </p>
      </div>
      <PullLeadsControls
        range={pull.range}
        onRangeChange={pull.setRange}
        fetching={pull.fetching}
        onPull={pull.pull}
      />
      {pull.leads.length > 0 && (
        <PulledLeadViewer
          leads={pull.leads}
          index={pull.index}
          onIndexChange={pull.setIndex}
        />
      )}
      <Button
        variant="outline"
        size="sm"
        className="w-full gap-2"
        onClick={onSwitchForm}
      >
        <Facebook className="h-4 w-4" />
        החלף טופס
      </Button>
    </div>
  );
}
