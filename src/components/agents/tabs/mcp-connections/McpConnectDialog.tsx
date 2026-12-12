import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { McpPresetButtons } from "./McpPresetButtons";
import type { McpConnectDraft } from "./useMcpConnectionWrites";

const EMPTY_DRAFT: McpConnectDraft = { name: "", url: "", bearer: "" };

/**
 * The "new connection" dialog: presets, name, URL and optional bearer.
 * `onConnect` gets the draft and a callback that closes and clears it.
 */
export function McpConnectDialog({
  connecting,
  onConnect,
}: {
  connecting: boolean;
  onConnect: (draft: McpConnectDraft, done: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);

  /** Change one field of the draft. */
  function set(key: keyof McpConnectDraft, value: string) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  /** Close the dialog and start the next draft empty. */
  function reset() {
    setOpen(false);
    setDraft(EMPTY_DRAFT);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4 me-1" />
          חיבור חדש
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>חיבור MCP Server</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <McpPresetButtons
            onPick={(name, url) => setDraft((d) => ({ ...d, name, url }))}
          />
          <div>
            <Label>שם</Label>
            <Input
              value={draft.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="לדוגמה: Notion"
            />
          </div>
          <div>
            <Label>URL</Label>
            <Input
              value={draft.url}
              onChange={(e) => set("url", e.target.value)}
              placeholder="https://mcp.example.com/"
              dir="ltr"
            />
          </div>
          <div>
            <Label>Bearer Token (אופציונלי)</Label>
            <Input
              type="password"
              value={draft.bearer}
              onChange={(e) => set("bearer", e.target.value)}
              dir="ltr"
            />
          </div>
          <Button
            onClick={() => onConnect(draft, reset)}
            disabled={!draft.name || !draft.url || connecting}
            className="w-full"
          >
            {connecting ? "מתחבר…" : "התחבר"}
          </Button>
          <p className="text-xs text-muted-foreground">
            תמיכת OAuth מלאה בקרוב. כרגע: HTTP MCP servers עם או בלי Bearer
            token.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
