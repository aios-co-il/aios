import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import { BlockNoteView } from "@blocknote/mantine";
import { Button } from "@/components/ui/button";
import { CopyItem } from "./types";
import { Loader2, Save } from "lucide-react";
import { asText } from "./copyText";
import { errorMessage } from "./copyErrors";
import {
  hydrateCopyVariations,
  parseCopyVariationsFromPayload,
} from "@/components/marketing/departments/creative/copyVariations";
import { readCopyPayload } from "../../copyPayload";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCreateBlockNote } from "@blocknote/react";
import { useEffect, useState } from "react";

/** Rich-text editor of the full copy document; saving re-reads its variations. */
export function CopyEditor({
  item,
  tenantId,
  onSaved,
}: {
  item: CopyItem;
  tenantId: string;
  onSaved: () => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const dark =
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark");
  const editor = useCreateBlockNote();

  useEffect(() => {
    const markdown = asText(item.payload?.copy_text);
    const parsed = markdown.trim()
      ? editor.tryParseMarkdownToBlocks(markdown)
      : [];
    const blocks =
      parsed.length > 0
        ? parsed
        : [{ type: "paragraph" as const, content: " " }];
    editor.replaceBlocks(editor.document, blocks);
  }, [editor, item.id, item.payload?.copy_text]);

  /** Saves the edited document and its variations. */
  async function save() {
    setSaving(true);
    try {
      const markdown = editor.blocksToMarkdownLossy(editor.document);
      const copyVariations = hydrateCopyVariations(
        markdown,
        parseCopyVariationsFromPayload(item.payload),
      );
      const nextPayload = {
        ...(item.payload ?? {}),
        copy_text: markdown,
        copy_variations: copyVariations,
        department: "copy",
      };
      const { error: itemError } = await supabase
        .from("marketing_work_items")
        .update({ payload: readCopyPayload(nextPayload) })
        .eq("id", item.id)
        .eq("tenant_id", tenantId);
      if (itemError) {
        throw itemError;
      }
      const { error: assetError } = await supabase
        .from("marketing_assets")
        .insert({
          tenant_id: tenantId,
          item_id: item.id,
          stage_id: item.current_stage_id,
          type: "copy",
          content: markdown,
          meta: { source: "manual_edit", skin_slug: "copywriter" },
        });
      if (assetError) {
        throw assetError;
      }
      toast.success("נשמר");
      await onSaved();
    } catch (error: unknown) {
      toast.error(errorMessage(error, "השמירה נכשלה"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex justify-end border-b px-3 py-1.5">
        <Button
          size="sm"
          variant="ghost"
          className="h-7 gap-1 text-xs"
          onClick={() => void save()}
          disabled={saving}
        >
          {saving ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Save className="h-3 w-3" />
          )}
          שמור
        </Button>
      </div>
      <div
        className="copy-bn p-4 [&_.bn-container]:w-full [&_.bn-container]:[direction:rtl] [&_.bn-editor]:w-full [&_.bn-editor]:max-w-none [&_.bn-editor]:text-right [&_.bn-block-content]:text-right"
        dir="rtl"
      >
        <BlockNoteView editor={editor} theme={dark ? "dark" : "light"} />
      </div>
    </div>
  );
}
