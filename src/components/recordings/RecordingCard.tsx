import { useState } from "react";
import { format } from "date-fns";
import { Card } from "@/components/ui/card";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { recordingSourceLabel } from "./recordingSourceLabel";
import { AssignmentChip } from "./card/AssignmentChip";
import { DeleteRecordingDialog } from "./card/DeleteRecordingDialog";
import { PlayerDialog } from "./card/PlayerDialog";
import { RecordingAssignmentDialog } from "./card/RecordingAssignmentDialog";
import { RecordingMenu } from "./card/RecordingMenu";
import { RecordingThumbnail } from "./card/RecordingThumbnail";
import { RenameRecordingDialog } from "./card/RenameRecordingDialog";
import { SuggestionBar } from "./card/SuggestionBar";
import { SummaryActions } from "./card/SummaryActions";
import { lastSummaryFailed } from "./card/recordingFacts";
import type { RecordingCardProps } from "./card/types";
import { usePlayRecording } from "./card/usePlayRecording";
import { useRenameRecording } from "./card/useRenameRecording";

export type { FeedRecording, FolderOption } from "./card/types";

/** One recording in the recordings feed: thumbnail, title, assignment and actions. */
export function RecordingCard(props: RecordingCardProps) {
  const { rec, clients, agencies, campaignerNames = [] } = props;
  const { orgName } = useCarmenIdentity();
  const play = usePlayRecording(rec);
  const rename = useRenameRecording(rec, props.onRename);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const suggestedClientName =
    rec.suggested_client_id && !rec.client_id
      ? (clients.find((c) => c.id === rec.suggested_client_id)?.name ?? null)
      : null;
  const assignedAgencyName = rec.agency_id
    ? agencies.find((agency) => agency.id === rec.agency_id)?.name
    : null;

  return (
    <>
      <Card className="overflow-hidden group hover:shadow-lg transition-all">
        <RecordingThumbnail
          rec={rec}
          refreshingPlay={play.refreshingPlay}
          onPlay={play.handlePlayClick}
        />
        <div className="p-3 space-y-2">
          <div className="flex items-start justify-between gap-1">
            <div className="min-w-0">
              <div className="font-medium text-sm leading-snug line-clamp-2">
                {rec.meeting_topic || "ללא נושא"}
              </div>
              <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2 flex-wrap">
                {rec.start_time && (
                  <span>
                    {format(new Date(rec.start_time), "dd/MM/yy HH:mm")}
                  </span>
                )}
                <span>{recordingSourceLabel(rec.source, orgName)}</span>
              </div>
            </div>
            <RecordingMenu
              rec={rec}
              folders={props.folders}
              onRename={rename.start}
              onAssign={() => setAssignmentOpen(true)}
              onCreateSummary={props.onCreateSummary}
              onMoveToFolder={props.onMoveToFolder}
              onDelete={() => setDeleteOpen(true)}
            />
          </div>
          {suggestedClientName && (
            <SuggestionBar
              clientName={suggestedClientName}
              onAccept={() => props.onAcceptSuggestion?.(rec)}
              onReject={() => props.onRejectSuggestion?.(rec)}
            />
          )}
          <div className="flex items-center justify-between gap-2">
            <AssignmentChip
              rec={rec}
              campaignerNames={campaignerNames}
              assignedAgencyName={assignedAgencyName}
            />
            <SummaryActions {...props} />
          </div>
          {lastSummaryFailed(rec) && (
            <p className="text-xs text-destructive">
              הסיכום האחרון שביקשת לא התקבל. אפשר לבקש אותו שוב.
            </p>
          )}
        </div>
      </Card>

      <RecordingAssignmentDialog
        {...props}
        open={assignmentOpen}
        onOpenChange={setAssignmentOpen}
      />
      <RenameRecordingDialog currentName={rec.meeting_topic} rename={rename} />
      <PlayerDialog
        rec={rec}
        open={play.playOpen}
        onOpenChange={play.setPlayOpen}
      />
      <DeleteRecordingDialog
        name={rec.meeting_topic}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={() => props.onDelete(rec)}
      />
    </>
  );
}

export { RecordingPlaybackDeepLinkPlayer } from "@/hooks/useRecordingPlaybackDeepLink";
