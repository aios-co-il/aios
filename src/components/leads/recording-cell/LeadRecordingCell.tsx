import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useStartRecordingProcessing } from "@/hooks/useStartRecordingProcessing";
import type { LeadRecordingItem } from "@/lib/leadRecordings";
import { openLeadRecording } from "./openLeadRecording";
import { uploadLeadRecordings } from "./uploadLeadRecordings";

/** A lead row's recordings as links, with a button that uploads more. */
export function LeadRecordingCell({
  leadId,
  tenantId,
  agencyId,
  recordings,
}: {
  leadId: string;
  tenantId: string | null;
  agencyId?: string | null;
  recordings: Array<LeadRecordingItem>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const startProcessingUploads = useStartRecordingProcessing(() =>
    queryClient.invalidateQueries({
      queryKey: ["lead-call-recordings", tenantId],
    }),
  );

  const upload = useMutation({
    mutationFn: (files: Array<File>) =>
      uploadLeadRecordings({ tenantId, leadId, agencyId, files }),
    onSuccess: async (uploadedIds) => {
      queryClient.invalidateQueries({
        queryKey: ["lead-call-recordings", tenantId],
      });
      toast({ title: "ההקלטה הועלתה" });
      await startProcessingUploads(uploadedIds);
    },
    onError: (error: Error) => {
      toast({
        title: "לא ניתן להעלות הקלטה",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  function openRecording(item: LeadRecordingItem) {
    return openLeadRecording(item, (message) =>
      toast({
        title: "לא ניתן לפתוח את ההקלטה",
        description: message,
        variant: "destructive",
      }),
    );
  }

  return (
    <div
      className="flex min-w-0 flex-col items-start gap-1"
      onClick={(event) => event.stopPropagation()}
    >
      {recordings.map((item) => (
        <button
          key={item.id}
          type="button"
          className="max-w-full truncate text-primary underline"
          onClick={() => openRecording(item)}
        >
          {item.label}
        </button>
      ))}
      <input
        ref={inputRef}
        type="file"
        accept="audio/*,video/*"
        multiple
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) {
            upload.mutate(files);
          }
        }}
      />
      <button
        type="button"
        className="text-xs text-muted-foreground hover:text-primary"
        disabled={upload.isPending || !tenantId}
        onClick={() => inputRef.current?.click()}
      >
        {upload.isPending
          ? "מעלה..."
          : recordings.length
            ? "העלה עוד"
            : "העלה הקלטה"}
      </button>
    </div>
  );
}
