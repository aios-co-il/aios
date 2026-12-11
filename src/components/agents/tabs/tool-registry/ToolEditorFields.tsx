import { Shield } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { AgentTool } from "./agentTool";
import { HandlerKindSelect } from "./HandlerKindSelect";

/** The editable fields of one tool, its JSON schema and its two switches. */
export function ToolEditorFields({
  tool,
  schemaText,
  onChange,
  onSchemaChange,
}: {
  tool: AgentTool;
  schemaText: string;
  onChange: (tool: AgentTool) => void;
  onSchemaChange: (text: string) => void;
}) {
  /** Change one field of the edited tool. */
  function set<K extends keyof AgentTool>(key: K, value: AgentTool[K]) {
    onChange({ ...tool, [key]: value });
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <LabeledInput
          label="שם (snake_case)"
          value={tool.name}
          onChange={(v) => set("name", v)}
          placeholder="send_email"
        />
        <LabeledInput
          label="תווית (לתצוגה)"
          value={tool.display_name ?? ""}
          onChange={(v) => set("display_name", v)}
          placeholder="שליחת אימייל"
        />
      </div>
      <div>
        <Label>תיאור (לסוכן)</Label>
        <Textarea
          value={tool.description ?? ""}
          onChange={(e) => set("description", e.target.value)}
          rows={2}
          placeholder="מה הכלי עושה ומתי להשתמש בו..."
        />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <LabeledInput
          label="קטגוריה"
          value={tool.category ?? ""}
          onChange={(v) => set("category", v)}
        />
        <HandlerKindSelect
          value={tool.handler_kind}
          onChange={(v) => set("handler_kind", v)}
        />
        <LabeledInput
          label="שם הפונקציה"
          value={tool.handler_ref ?? ""}
          onChange={(v) => set("handler_ref", v)}
          placeholder="send-email"
        />
      </div>
      <div>
        <Label>Input Schema (JSON Schema)</Label>
        <Textarea
          value={schemaText}
          onChange={(e) => onSchemaChange(e.target.value)}
          rows={8}
          className="font-mono text-xs"
        />
      </div>
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <Switch
            checked={tool.requires_approval}
            onCheckedChange={(v) => set("requires_approval", v)}
          />
          <Shield className="h-4 w-4" />
          דורש אישור אנושי
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <Switch
            checked={tool.enabled}
            onCheckedChange={(v) => set("enabled", v)}
          />
          פעיל
        </label>
      </div>
    </div>
  );
}

/** A label over a text input. */
function LabeledInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}
