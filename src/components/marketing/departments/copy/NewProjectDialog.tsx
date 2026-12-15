import {
  type BriefFile,
  copyClientContext,
  filesFromAttachments,
} from "../../copyPayload";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Plus } from "lucide-react";
import { findCopyStage } from "./copyStage";
import { errorMessage } from "./copyErrors";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useState } from "react";

/** Dialog that creates a copy project, with the default client's context when one is set. */
export function NewProjectDialog({
  open,
  onClose,
  tenantId,
  defaultClientId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  tenantId: string;
  defaultClientId?: string | null;
  onCreated: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  /** Creates the project and opens it. */
  async function create() {
    if (!title.trim()) {
      return;
    }
    setSaving(true);
    try {
      let pipelineId: string | null = null;
      let stageId: string | null = null;
      let website: string | null = null;
      let files: Array<BriefFile> = [];
      if (defaultClientId) {
        ({ pipelineId, stageId } = await findCopyStage(
          defaultClientId,
          tenantId,
        ));
        const { data: client } = await supabase
          .from("clients")
          .select("website,attachments")
          .eq("id", defaultClientId)
          .maybeSingle();
        website = client?.website ?? null;
        files = filesFromAttachments(client?.attachments);
      }
      const { data, error } = await supabase
        .from("marketing_work_items")
        .insert({
          tenant_id: tenantId,
          client_id: defaultClientId ?? null,
          pipeline_id: pipelineId,
          current_stage_id: stageId,
          title: title.trim(),
          status: "draft",
          payload: {
            department: "copy",
            content_type: "posts",
            intake_source: "studio",
            ...copyClientContext(website, files),
          },
        })
        .select("id")
        .single();
      if (error) {
        throw error;
      }
      setTitle("");
      onCreated(data.id);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "יצירת הפרויקט נכשלה"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>פרויקט קופי חדש</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div>
            <Label>שם הפרויקט</Label>
            <Input
              className="mt-1"
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && void create()}
              placeholder="למשל: השקת שירות חדש"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            אחרי היצירה תפתחנה ההגדרות: סוג תוצר, שיוך ללקוח, בריף והקלטות.
          </p>
          <Button
            onClick={() => void create()}
            disabled={saving || !title.trim()}
            className="gap-1.5"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            צור פרויקט
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
