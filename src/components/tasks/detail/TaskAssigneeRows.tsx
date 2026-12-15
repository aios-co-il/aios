import { useState } from "react";
import { Building2, ExternalLink, Megaphone, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";

import { AssignmentRow } from "./AssignmentRow";
import { AssignmentChip, AssignmentSearch } from "./AssignmentSearch";
import { personInitials } from "./taskDetailModel";
import type { TaskDetailState } from "./useTaskDetail";

/** Who gave the task, its assignee, its client and its lead. */
export function TaskAssigneeRows({
  detail,
  onViewLead,
}: {
  detail: TaskDetailState;
  onViewLead: () => void;
}) {
  const { form } = detail;
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [campaignerDropdownOpen, setCampaignerDropdownOpen] = useState(false);
  const [leadDropdownOpen, setLeadDropdownOpen] = useState(false);

  return (
    <>
      {form.creatorName && (
        <AssignmentRow icon={<UserRound className="h-3 w-3" />} label="נתן">
          <span className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-1.5 py-0.5 text-xs max-w-full">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-[9px] font-bold">
              {personInitials(form.creatorName)}
            </span>
            <span className="truncate">{form.creatorName}</span>
          </span>
        </AssignmentRow>
      )}
      <AssignmentRow icon={<Megaphone className="h-3 w-3" />} label="שויכה ל">
        {detail.assignedCampaignerName && !campaignerDropdownOpen ? (
          <AssignmentChip
            name={detail.assignedCampaignerName}
            onOpen={() => setCampaignerDropdownOpen(true)}
            onClear={() => detail.handleAssignedCampaignerChange(null)}
          />
        ) : (
          <AssignmentSearch
            open={campaignerDropdownOpen}
            setOpen={setCampaignerDropdownOpen}
            search={form.campaignerSearch}
            setSearch={form.setCampaignerSearch}
            placeholder="חפש..."
            options={detail.filteredCampaigners.map((c) => ({
              id: c.id,
              name: c.full_name,
            }))}
            onPick={(id) => detail.handleAssignedCampaignerChange(id)}
          />
        )}
      </AssignmentRow>
      <AssignmentRow icon={<Building2 className="h-3 w-3" />} label="לקוח">
        {detail.selectedClientName && !clientDropdownOpen ? (
          <AssignmentChip
            name={detail.selectedClientName}
            onOpen={() => setClientDropdownOpen(true)}
            onClear={() => {
              form.setClientId("");
              form.setClientSearch("");
            }}
          />
        ) : (
          <AssignmentSearch
            open={clientDropdownOpen}
            setOpen={setClientDropdownOpen}
            search={form.clientSearch}
            setSearch={form.setClientSearch}
            placeholder="חפש..."
            options={detail.filteredClients.map((c) => ({
              id: c.id,
              name: c.name,
            }))}
            onPick={form.setClientId}
          />
        )}
      </AssignmentRow>
      <AssignmentRow icon={<UserRound className="h-3 w-3" />} label="ליד">
        {detail.selectedLeadName && !leadDropdownOpen ? (
          <div className="flex items-center gap-1 min-w-0">
            <AssignmentChip
              name={detail.selectedLeadName}
              withInitials={false}
              onOpen={() => setLeadDropdownOpen(true)}
              onClear={() => {
                form.setLeadId("");
                form.setLeadSearch("");
              }}
            />
            {detail.fullLeadData && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-1.5 text-[10px] gap-1"
                onClick={onViewLead}
              >
                <ExternalLink className="h-3 w-3" />
                צפה
              </Button>
            )}
          </div>
        ) : (
          <AssignmentSearch
            open={leadDropdownOpen}
            setOpen={setLeadDropdownOpen}
            search={form.leadSearch}
            setSearch={form.setLeadSearch}
            placeholder="חפש..."
            options={detail.filteredLeads.map((l) => ({
              id: l.id,
              name: l.company_name || "ליד",
            }))}
            onPick={form.setLeadId}
          />
        )}
      </AssignmentRow>
    </>
  );
}
