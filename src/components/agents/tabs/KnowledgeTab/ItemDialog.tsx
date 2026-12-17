import { useState } from "react";
import type { KnowledgeItem } from "@/hooks/useAgentKnowledge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Render item dialog from its typed view data. */
export function ItemDialog({
  folderId,
  onSubmit,
  submitting,
}: {
  folderId: string | null;
  onSubmit: (input: Partial<KnowledgeItem>) => Promise<void>;
  submitting: boolean;
}) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [kind, setKind] = useState("note");
  const [url, setUrl] = useState("");

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>פריט ידע חדש</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <div>
          <Label>סוג</Label>
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="note">פתק</SelectItem>
              <SelectItem value="document">מסמך</SelectItem>
              <SelectItem value="link">קישור</SelectItem>
              <SelectItem value="snippet">קטע</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>כותרת</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        {kind === "link" && (
          <div>
            <Label>URL</Label>
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://"
            />
          </div>
        )}
        <div>
          <Label>תוכן</Label>
          <Textarea
            rows={6}
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>
        <Button
          onClick={() =>
            onSubmit({ title, content, kind, url, folder_id: folderId })
          }
          disabled={!title || submitting}
          className="w-full"
        >
          {submitting ? "שומר..." : "שמור"}
        </Button>
      </div>
    </DialogContent>
  );
}
