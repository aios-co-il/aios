import { Edit, Shield, Trash2, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { AgentTool } from "./agentTool";

/**
 * One tool: its name, badges and handler, a switch, edit and delete. Global
 * tools (`tenant_id` null) show locked.
 */
export function ToolRegistryRow({
  tool,
  onToggle,
  onEdit,
  onDelete,
}: {
  tool: AgentTool;
  onToggle: (enabled: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const isGlobal = tool.tenant_id === null;
  return (
    <div className="flex items-center gap-2 p-2 rounded border">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
            {tool.name}
          </code>
          <span className="text-sm font-medium truncate">
            {tool.display_name || tool.name}
          </span>
          {tool.requires_approval && (
            <Badge variant="outline" className="gap-1">
              <Shield className="h-3 w-3" />
              אישור
            </Badge>
          )}
          <Badge variant="secondary" className="gap-1">
            <Zap className="h-3 w-3" />
            {tool.handler_kind}
          </Badge>
          {isGlobal && <Badge variant="outline">גלובלי</Badge>}
        </div>
        {tool.description && (
          <p className="text-xs text-muted-foreground mt-1 truncate">
            {tool.description}
          </p>
        )}
        {tool.handler_ref && (
          <code className="text-[10px] text-muted-foreground">
            → {tool.handler_ref}
          </code>
        )}
      </div>
      <Switch
        checked={tool.enabled}
        onCheckedChange={onToggle}
        disabled={isGlobal}
      />
      <Button size="sm" variant="ghost" onClick={onEdit} disabled={isGlobal}>
        <Edit className="h-4 w-4" />
      </Button>
      <Button size="sm" variant="ghost" onClick={onDelete} disabled={isGlobal}>
        <Trash2 className="h-4 w-4 text-destructive" />
      </Button>
    </div>
  );
}
