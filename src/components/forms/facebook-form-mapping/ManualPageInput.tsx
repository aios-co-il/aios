import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormMappingSection } from "./useFormMappingSection";

/** Typing a page id and its page token by hand. */
export function ManualPageInput({ m }: { m: FormMappingSection }) {
  const id = m.manualPageId.trim();
  const token = m.manualPageToken.trim();

  /** Uses the typed page and token when both are there. */
  function confirmPage() {
    if (id && token) {
      m.setPageTokens((prev) => ({ ...prev, [id]: token }));
      m.setSelectedPageId(id);
      m.setSelectedFormId("");
      m.setFieldMappings({});
      m.setShowManualPageInput(false);
      toast.success("Page ID הוזן בהצלחה");
    } else {
      toast.error("יש להזין גם Page ID וגם Page Access Token");
    }
  }

  return (
    <div className="space-y-2">
      <Input
        placeholder="הזן Page ID (למשל: 123456789)"
        value={m.manualPageId}
        onChange={(e) => m.setManualPageId(e.target.value)}
      />
      <Input
        placeholder="הזן Page Access Token (חובה להזנה ידנית)"
        value={m.manualPageToken}
        onChange={(e) => m.setManualPageToken(e.target.value)}
        type="password"
      />
      <div className="flex gap-2">
        <Button size="sm" onClick={confirmPage} disabled={!id || !token}>
          אשר
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => m.setShowManualPageInput(false)}
        >
          ביטול
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        לקבלת Page Access Token: לך ל-Graph Explorer, בחר את העמוד הספציפי
        ב-"User or Page" ולחץ "Generate Access Token"
      </p>
    </div>
  );
}
