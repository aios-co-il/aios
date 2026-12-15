import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isHandlerKind, type AgentTool } from "./agentTool";

type HandlerKind = AgentTool["handler_kind"];

/** Picks what runs the tool: an edge function, internal code or an MCP server. */
export function HandlerKindSelect({
  value,
  onChange,
}: {
  value: HandlerKind;
  onChange: (value: HandlerKind) => void;
}) {
  return (
    <div>
      <Label>סוג מבצע</Label>
      <Select
        value={value}
        onValueChange={(value) => {
          if (isHandlerKind(value)) {
            onChange(value);
          }
        }}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="edge">Edge Function</SelectItem>
          <SelectItem value="internal">Internal</SelectItem>
          <SelectItem value="mcp">MCP Server</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
