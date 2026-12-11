import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AgentTool } from "./agentTool";
import { ToolEditorFields } from "./ToolEditorFields";

/** The dialog that creates or edits one tool; open while `tool` is set. */
export function ToolEditorDialog({
  tool,
  schemaText,
  saving,
  onChange,
  onSchemaChange,
  onClose,
  onSave,
}: {
  tool: AgentTool | null;
  schemaText: string;
  saving: boolean;
  onChange: (tool: AgentTool) => void;
  onSchemaChange: (text: string) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <Dialog open={!!tool} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{tool?.id ? "עריכת כלי" : "כלי חדש"}</DialogTitle>
        </DialogHeader>
        {tool && (
          <ToolEditorFields
            tool={tool}
            schemaText={schemaText}
            onChange={onChange}
            onSchemaChange={onSchemaChange}
          />
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            ביטול
          </Button>
          <Button onClick={onSave} disabled={saving}>
            {saving ? "שומר..." : "שמור"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
