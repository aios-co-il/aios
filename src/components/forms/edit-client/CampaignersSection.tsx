/* eslint-disable @typescript-eslint/no-explicit-any -- rows come untyped from several lists */
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { FormLabel } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { CampaignerAssignmentPicker } from "@/components/clients/CampaignerAssignmentPicker";
import { ClientPilotCardFields } from "@/components/clients/pilot-card/ClientPilotCardFields";
import type { EditClientState } from "./useEditClientDialog";

/** The assigned campaigners with their cost, the picker and the pilot card fields. */
export function CampaignersSection({
  s,
  clientId,
}: {
  s: EditClientState;
  clientId: string;
}) {
  const { t } = s;
  const {
    assignedCampaigners,
    assignCampaignerMutation,
    removeCampaignerMutation,
    updateCampaignerPayment,
  } = s.campaigners;
  return (
    <div className="space-y-3 pt-4 border-t">
      <div>
        <FormLabel>{t("role_campaigner", true)} משויכים</FormLabel>
        <div className="space-y-2 mt-2">
          {assignedCampaigners && assignedCampaigners.length > 0 ? (
            assignedCampaigners.map((assignment: any) => (
              <div
                key={assignment.id}
                className="flex items-center gap-2 p-2 rounded-md bg-muted/50"
              >
                <Badge
                  variant="secondary"
                  className="text-sm flex items-center gap-1"
                >
                  {assignment.campaigners?.full_name ?? "—"}
                  <button
                    type="button"
                    onClick={() =>
                      removeCampaignerMutation.mutate(assignment.id)
                    }
                    className="hover:bg-destructive/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
                <div className="flex items-center gap-1 mr-auto">
                  <span className="text-xs text-muted-foreground">₪</span>
                  <Input
                    type="number"
                    className="h-7 w-24 text-sm"
                    placeholder="עלות"
                    defaultValue={assignment.campaigner_payment || ""}
                    onBlur={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      if (val !== (assignment.campaigner_payment || 0)) {
                        updateCampaignerPayment.mutate({
                          assignmentId: assignment.id,
                          payment: val,
                        });
                      }
                    }}
                  />
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              אין {t("role_campaigner", true)} משויכים
            </p>
          )}
        </div>
      </div>

      <div>
        <FormLabel>הוסף {t("role_campaigner")}</FormLabel>
        <CampaignerAssignmentPicker
          assignedCampaignerIds={(assignedCampaigners || []).map(
            (assignment: any) => assignment.campaigner_id,
          )}
          triggerClassName="mt-2 w-full"
          onAssign={(campaignerId) =>
            assignCampaignerMutation.mutateAsync(campaignerId)
          }
        />
      </div>
      <ClientPilotCardFields clientId={clientId} />
    </div>
  );
}
