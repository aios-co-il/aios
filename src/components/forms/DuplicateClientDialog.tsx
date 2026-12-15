import { useState, useEffect } from "react";
import { InlineDialog } from "@/components/ui/inline-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Copy, Loader2 } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { DuplicateOptionRow } from "./duplicate-client/DuplicateOptionRow";
import { useDuplicateClient } from "./duplicate-client/useDuplicateClient";

interface DuplicateClientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: { id: string; name: string } | null;
  onDuplicated?: (newClientId: string) => void;
  /** Render embedded in the page flow instead of as a modal overlay. */
  inline?: boolean;
}

/** Copies a client into a new one, optionally with contacts, team and credentials. */
export function DuplicateClientDialog({
  open,
  onOpenChange,
  client,
  onDuplicated,
  inline = false,
}: DuplicateClientDialogProps) {
  const { tenantId } = useCurrentTenant();
  const [newName, setNewName] = useState("");
  const [includeContacts, setIncludeContacts] = useState(true);
  const [includeTeam, setIncludeTeam] = useState(true);
  const [includeCredentials, setIncludeCredentials] = useState(false);

  useEffect(() => {
    if (open && client) {
      setNewName(`${client.name} (עותק)`);
      setIncludeContacts(true);
      setIncludeTeam(true);
      setIncludeCredentials(false);
    }
  }, [open, client]);

  const mutation = useDuplicateClient({
    client,
    newName,
    options: { includeContacts, includeTeam, includeCredentials },
    tenantId,
    onOpenChange,
    onDuplicated,
  });

  return (
    <InlineDialog
      open={open}
      onOpenChange={onOpenChange}
      inline={inline}
      className="max-w-md"
      title={
        <span className="flex items-center gap-2">
          <Copy className="h-5 w-5" />
          שכפול לקוח
        </span>
      }
      description={
        <>
          יצירת לקוח חדש על בסיס <strong>{client?.name}</strong> עם כל הפרטים
          שתבחר.
        </>
      }
      footer={
        <>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            ביטול
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            disabled={!newName.trim() || mutation.isPending}
          >
            {mutation.isPending && (
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            )}
            <Copy className="ml-2 h-4 w-4" />
            שכפל לקוח
          </Button>
        </>
      }
    >
      <div className="space-y-4 py-2">
        <div className="space-y-2">
          <Label htmlFor="dup-name">שם הלקוח החדש</Label>
          <Input
            id="dup-name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="שם הלקוח החדש"
            autoFocus
          />
        </div>

        <div className="space-y-3 rounded-lg border p-3">
          <Label className="text-sm font-medium">
            מה לשכפל בנוסף לפרטי הלקוח הבסיסיים?
          </Label>

          <DuplicateOptionRow
            checked={includeContacts}
            onChange={setIncludeContacts}
            title="אנשי קשר נוספים"
            hint="כל אנשי הקשר המשניים של הלקוח"
          />
          <DuplicateOptionRow
            checked={includeTeam}
            onChange={setIncludeTeam}
            title="צוות עבודה (קמפיינרים)"
            hint="שיוך הקמפיינרים והאחוזים"
          />
          <DuplicateOptionRow
            checked={includeCredentials}
            onChange={setIncludeCredentials}
            title="אישורי גישה (סיסמאות/קישורים)"
            hint="שמות משתמש וסיסמאות לשירותים"
          />
        </div>
      </div>
    </InlineDialog>
  );
}
