import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  PulseCampaignGoal,
  PulseCampaignGoalRow,
} from "@/lib/pulseCampaignGoals";
import type { PulsePeriod, PulseSnapshotRow } from "@/lib/pulseDashboard";
import { PulseClientCallCell } from "./PulseClientCallCell";
import { CampaignGoalTable } from "./raw-card/CampaignGoalTable";
import {
  formatDate,
  GOAL_SECTION_LABELS,
  GOAL_SECTION_ORDER,
} from "./raw-card/labels";

export type PulseClientRawCardProps = {
  clientName: string;
  campaignerName: string;
  agencyName: string;
  period: PulsePeriod;
  pulse: PulseSnapshotRow | null;
  campaignsByGoal: Partial<
    Record<PulseCampaignGoal, Array<PulseCampaignGoalRow>>
  >;
  lastCampaignTouchAt: string | null;
  onOpenClient: () => void;
  onCallLog: () => void;
};

/** A client's raw pulse card: header details and campaigns grouped by goal. */
export function PulseClientRawCard({
  clientName,
  campaignerName,
  agencyName,
  period,
  pulse,
  campaignsByGoal,
  lastCampaignTouchAt,
  onOpenClient,
  onCallLog,
}: PulseClientRawCardProps) {
  const sections = GOAL_SECTION_ORDER.map((goal) => ({
    goal,
    label: GOAL_SECTION_LABELS[goal],
    campaigns: (campaignsByGoal[goal] ?? [])
      .slice()
      .sort((a, b) => a.campaign_name.localeCompare(b.campaign_name, "he")),
  })).filter((section) => section.campaigns.length > 0);

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-3 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <CardTitle className="text-lg font-semibold">{clientName}</CardTitle>
          <div className="flex flex-wrap gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              onClick={onOpenClient}
            >
              <ExternalLink className="ml-1 h-3.5 w-3.5" />
              כרטיס לקוח
            </Button>
            {pulse ? (
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                onClick={onCallLog}
              >
                שיחת לקוח
              </Button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="text-muted-foreground">סוכנות: </span>
            {agencyName}
          </div>
          <div>
            <span className="text-muted-foreground">קמפיינר: </span>
            {campaignerName}
          </div>
          <PulseClientCallCell pulse={pulse} onCallLog={onCallLog} />
          <div>
            <span className="text-muted-foreground">נגיעה בקמפיין: </span>
            {formatDate(lastCampaignTouchAt)}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {sections.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            אין קמפיינים עם הוצאה בטווח שנבחר
          </p>
        ) : (
          sections.map((section) => (
            <div key={section.goal} className="space-y-2">
              <h3 className="text-sm font-medium text-foreground">
                {section.label}
              </h3>
              <CampaignGoalTable
                goal={section.goal}
                campaigns={section.campaigns}
                period={period}
              />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
