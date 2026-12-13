import { Button } from "@/components/ui/button";
import { mcpPresetFunctionUrl } from "@/lib/mcpPresetUrl";

const PRESETS = [
  {
    name: "Cursor",
    fn: "cursor-mcp",
    label: "🖱️ הוסף את Cursor (כרמן תוכל להפנות אליך משימות מורכבות ותיקונים)",
  },
  {
    name: "Claude",
    fn: "claude-mcp",
    label: "⚡ הוסף את Claude (כרמן תוכל לבקש ממנו משימות פיתוח)",
  },
  {
    name: "Manus",
    fn: "manus-mcp",
    label: "🤖 הוסף את Manus (כרמן תוכל להאציל לו משימות מורכבות)",
  },
  {
    name: "Grok",
    fn: "grok-mcp",
    label:
      "🪐 הוסף את Grok Bot (כרמן תוכל להפנות אליו משימות מורכבות ותיקונים)",
  },
];

/** One button per built-in MCP server; each fills the name and URL. */
export function McpPresetButtons({
  onPick,
}: {
  onPick: (name: string, url: string) => void;
}) {
  return (
    <>
      {PRESETS.map((preset) => (
        <Button
          key={preset.fn}
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => onPick(preset.name, mcpPresetFunctionUrl(preset.fn))}
        >
          {preset.label}
        </Button>
      ))}
      <p className="text-xs text-muted-foreground">
        ממלא שם + URL אוטומטית. הזן את ה-Bearer המתאים (CURSOR_MCP_BEARER /
        CLAUDE_MCP_BEARER / MANUS_MCP_BEARER / GROK_MCP_BEARER) ולחץ התחבר.
      </p>
    </>
  );
}
