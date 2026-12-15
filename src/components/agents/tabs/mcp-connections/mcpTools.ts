import { z } from "zod";

const text = z.string().optional().catch(undefined);

const mcpTool = z.object({ name: z.string(), description: text });

/** A named MCP tool is the unit displayed by the connection panel. */
export function readMcpTools(value: unknown) {
  return z
    .array(z.unknown())
    .catch([])
    .parse(value)
    .flatMap((raw) => {
      const p = mcpTool.safeParse(raw);

      return p.success ? [p.data] : [];
    });
}
