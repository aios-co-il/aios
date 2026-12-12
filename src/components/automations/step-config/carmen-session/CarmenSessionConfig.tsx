import { useEffect, useState } from "react";
import { CarmenAgentSelect } from "./CarmenAgentSelect";
import { CarmenConversationFields } from "./CarmenConversationFields";
import { CarmenSessionEndFields } from "./CarmenSessionEndFields";
import { CarmenSessionIntro, CarmenSessionSummary } from "./CarmenSessionNotes";
import { CarmenSourceLock } from "./CarmenSourceLock";
import type { CarmenFieldProps } from "./types";
import {
  useCarmenAgents,
  useCarmenConnections,
  useCarmenGroups,
} from "./useCarmenSources";

interface CarmenSessionConfigProps extends CarmenFieldProps {
  tenantId: string | undefined;
}

/** Settings of the "Carmen WhatsApp session" trigger. */
export function CarmenSessionConfig({
  tenantId,
  configuration,
  onConfigChange,
}: CarmenSessionConfigProps) {
  const { data: agents } = useCarmenAgents(tenantId);
  const { data: groups } = useCarmenGroups(tenantId);
  const { data: connections } = useCarmenConnections(tenantId);
  // Kept here so the search survives switching the scope away and back.
  const [groupSearch, setGroupSearch] = useState("");

  // Default to Manus if no connection is selected yet and Manus exists.
  useEffect(() => {
    if (!connections || connections.length === 0) {
      return;
    }
    if (!configuration?.carmen_integration_id) {
      const manus = connections.find((c) => c.integration_type === "manus_wa");
      if (manus) {
        onConfigChange("carmen_integration_id", manus.id);
      }
    }
    // Runs only when the list loads, so choosing "all connections" sticks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connections]);

  const fieldProps = { configuration, onConfigChange };
  return (
    <div className="space-y-4">
      <CarmenSessionIntro />
      <CarmenAgentSelect {...fieldProps} agents={agents} />
      <CarmenConversationFields {...fieldProps} />
      <CarmenSessionEndFields {...fieldProps} />
      <CarmenSourceLock
        {...fieldProps}
        groups={groups}
        connections={connections}
        groupSearch={groupSearch}
        onGroupSearchChange={setGroupSearch}
      />
      <CarmenSessionSummary />
    </div>
  );
}
