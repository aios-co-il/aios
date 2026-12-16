import { useState } from "react";
import { Library, Plus, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import {
  type AgentTool,
  type ToolDraft,
  EMPTY_TOOL,
} from "./tool-registry/agentTool";
import { ToolEditorDialog } from "./tool-registry/ToolEditorDialog";
import { ToolRegistryRow } from "./tool-registry/ToolRegistryRow";
import { useToolRegistry } from "./tool-registry/useToolRegistry";

/** Every tool agents can call, grouped by category, with an editor. */
export function ToolRegistryTab() {
  const { tenant } = useCurrentTenant();
  const tenantId = tenant?.id;
  const [editing, setEditing] = useState<ToolDraft | null>(null);
  const [schemaText, setSchemaText] = useState("");
  const { toolsQuery, save, remove, toggleEnabled } = useToolRegistry(
    tenantId,
    () => setEditing(null),
  );
  const tools = toolsQuery.data?.tools ?? [];
  const invalidTools = toolsQuery.data?.invalidTools ?? [];

  /** Open the editor on a copy of `tool`, or on a new empty tool. */
  function openEditor(tool?: AgentTool) {
    const draft = { ...(tool ?? EMPTY_TOOL) };
    setEditing(draft);
    setSchemaText(JSON.stringify(draft.input_schema, null, 2));
  }

  /** Delete a tool after the user confirms. */
  function confirmDelete(tool: Pick<AgentTool, "id" | "name">) {
    if (tool.id && confirm(`למחוק "${tool.name}"?`)) {
      remove.mutate(tool.id);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Library className="h-5 w-5 text-primary" />
        <h3 className="font-semibold">מאגר כלים (Tool Registry)</h3>
        <Badge variant="outline">{tools.length + invalidTools.length}</Badge>
        <div className="flex-1" />
        <Button size="sm" onClick={() => openEditor()}>
          <Plus className="h-4 w-4 ml-1" />
          כלי חדש
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        כל הכלים שזמינים לסוכנים. כלי עם{" "}
        <Shield className="inline h-3 w-3 mx-1" /> ידרוש אישור אנושי לפני ביצוע.
        ה-<code>handler_ref</code> מציין איזה Edge Function יקבל את הקריאה.
      </p>

      {invalidTools.map((tool) => (
        <Card
          key={tool.id}
          className="p-3 flex items-center justify-between gap-2"
        >
          <div role="alert">הגדרת כלי לא תקינה: {tool.name}</div>
          <Button
            variant="outline"
            disabled={tool.tenant_id !== tenantId || toggleEnabled.isPending}
            onClick={() => {
              setEditing(tool.draft);
              setSchemaText(tool.schemaText);
            }}
          >
            תיקון כלי לא תקין
          </Button>
          <Button
            variant="outline"
            disabled={
              tool.tenant_id !== tenantId ||
              !tool.enabled ||
              toggleEnabled.isPending
            }
            onClick={() =>
              toggleEnabled.mutate({ id: tool.id, enabled: false })
            }
          >
            {tool.enabled ? "השבתת כלי לא תקין" : "הכלי מושבת"}
          </Button>
          <Button
            variant="destructive"
            disabled={tool.tenant_id !== tenantId}
            onClick={() => confirmDelete(tool)}
          >
            מחיקת כלי לא תקין
          </Button>
        </Card>
      ))}
      {toolsQuery.isError && <div role="alert">טעינת מאגר הכלים נכשלה</div>}

      {toolsQuery.isLoading ? (
        <div className="text-sm text-muted-foreground">טוען...</div>
      ) : tools.length === 0 &&
        invalidTools.length === 0 &&
        !toolsQuery.isError ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          עדיין אין כלים. לחץ "כלי חדש" כדי להתחיל.
        </Card>
      ) : (
        Object.entries(groupByCategory(tools)).map(([category, list]) => (
          <Card key={category} className="p-3">
            <h4 className="text-sm font-medium mb-2 text-muted-foreground">
              {category}
            </h4>
            <div className="space-y-2">
              {list.map((tool) => (
                <ToolRegistryRow
                  key={tool.id}
                  tool={tool}
                  onToggle={(enabled) =>
                    tool.id && toggleEnabled.mutate({ id: tool.id, enabled })
                  }
                  onEdit={() => openEditor(tool)}
                  onDelete={() => confirmDelete(tool)}
                />
              ))}
            </div>
          </Card>
        ))
      )}

      <ToolEditorDialog
        tool={editing}
        schemaText={schemaText}
        saving={save.isPending}
        onChange={setEditing}
        onSchemaChange={setSchemaText}
        onClose={() => setEditing(null)}
        onSave={() => editing && save.mutate({ tool: editing, schemaText })}
      />
    </div>
  );
}

/** The tools grouped by category, in the order they arrive. */
function groupByCategory(tools: Array<AgentTool>) {
  const byCategory: Record<string, Array<AgentTool>> = {};
  for (const tool of tools) {
    const category = tool.category || "general";
    (byCategory[category] ||= []).push(tool);
  }

  return byCategory;
}
