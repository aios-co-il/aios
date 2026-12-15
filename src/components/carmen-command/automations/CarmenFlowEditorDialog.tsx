import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import FlowEditor from "@/components/automations/FlowEditor";

/** The full-screen flow editor for one Carmen automation. */
export function CarmenFlowEditorDialog({
  automationId,
  onClose,
}: {
  automationId: string | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!automationId}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent
        dir="rtl"
        className="max-w-[100vw] w-screen h-[100dvh] max-h-[100dvh] p-0 gap-0 overflow-hidden rounded-none sm:rounded-none [&>button:last-child]:hidden"
        // Close only through the editor's own "סגירה" button so unsaved flow
        // edits are not lost to a stray Escape / outside click (e.g. a toast).
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogTitle className="sr-only">עריכת אוטומציית כרמן</DialogTitle>
        <DialogDescription className="sr-only">
          עורך הפלוו של אוטומציית כרמן
        </DialogDescription>
        {automationId && (
          <FlowEditor
            key={automationId}
            automationId={automationId}
            onClose={onClose}
            className="flex-1 min-h-0"
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
