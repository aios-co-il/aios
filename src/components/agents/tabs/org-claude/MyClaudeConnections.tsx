import { useState } from "react";
import { Button } from "@/components/ui/button";
import { OrgClaudeLineSelect } from "./OrgClaudeLineSelect";
import {
  type MyClaudeConnection,
  useMoveClaudeConnection,
  useMyClaudeConnections,
} from "./useMyClaudeConnections";

/**
 * The signed-in user's saved Claude connections, each with its line. Moving one to another line
 * keeps its routine, wake word and phones, so nothing is pasted again.
 */
export function MyClaudeConnections({ tenantId }: { tenantId: string }) {
  const connections = useMyClaudeConnections(tenantId);

  if (connections.error) {
    return (
      <p className="text-xs text-destructive">
        טעינת החיבורים השמורים נכשלה: {connections.error.message}
      </p>
    );
  }
  if (!connections.data?.length) {
    return null;
  }
  return (
    <div className="space-y-3 rounded-md border p-3">
      <p className="text-sm">
        ✓ החיבורים השמורים שלך. הכתובת והטוקן שמורים ולא מוצגים שוב. אפשר להעביר
        חיבור לקו אחר בלי להדביק אותם שוב, ומאז הוא עונה רק בקו החדש.
      </p>
      {connections.data.map((connection) => (
        <ConnectionLine
          // Back to the saved line after each move.
          key={`${connection.link_id}:${connection.integration_id}`}
          tenantId={tenantId}
          connection={connection}
        />
      ))}
    </div>
  );
}

function ConnectionLine({
  tenantId,
  connection,
}: {
  tenantId: string;
  connection: MyClaudeConnection;
}) {
  const move = useMoveClaudeConnection(tenantId);
  const [lineId, setLineId] = useState(connection.integration_id);

  return (
    <div className="flex items-end gap-2">
      <div className="flex-1">
        <OrgClaudeLineSelect
          tenantId={tenantId}
          id={`claude-line-${connection.link_id}`}
          label={`הקו של "${connection.wake_word}"`}
          value={lineId}
          onChange={setLineId}
        />
      </div>
      <Button
        size="sm"
        variant="outline"
        disabled={lineId === connection.integration_id || move.isPending}
        onClick={() => move.mutate({ linkId: connection.link_id, lineId })}
      >
        העברה לקו הזה
      </Button>
    </div>
  );
}
