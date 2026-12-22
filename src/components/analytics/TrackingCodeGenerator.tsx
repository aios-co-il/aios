import { useEffect, useRef, useState } from "react";
import { copyToClipboard } from "@/lib/copyToClipboard";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { embedCodeFor } from "./tracking-code/embedCode";
import { EmptyTrackingCodes } from "./tracking-code/EmptyTrackingCodes";
import { InstallInstructions } from "./tracking-code/InstallInstructions";
import { NewTrackingCodeDialog } from "./tracking-code/NewTrackingCodeDialog";
import { TrackingConfigCard } from "./tracking-code/TrackingConfigCard";
import type { Client, TrackingConfig } from "./tracking-code/types";

interface TrackingCodeGeneratorProps {
  clients: Array<Client>;
  trackingConfigs: Array<TrackingConfig>;
  onCreateConfig: (data: { clientId: string; domain: string }) => void;
  isCreating: boolean;
  onViewDashboard?: (clientId: TrackingConfig["client_id"]) => void;
}

/** Tracking codes per client: create one, copy its snippet, open its stats. */
export function TrackingCodeGenerator({
  clients,
  trackingConfigs,
  onCreateConfig,
  isCreating,
  onViewDashboard,
}: TrackingCodeGeneratorProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copiedReset = useRef<ReturnType<typeof setTimeout>>();
  // A copy just before the page closes must not update it afterwards.
  useEffect(() => () => clearTimeout(copiedReset.current), []);

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

  /** Copies the snippet and marks its card as copied for two seconds. */
  async function copyCode(text: string, id: string) {
    if (await copyToClipboard(text, "הקוד הועתק!")) {
      setCopiedId(id);
      clearTimeout(copiedReset.current);
      copiedReset.current = setTimeout(() => setCopiedId(null), 2000);
    }
  }

  // Get clients that don't have tracking yet
  const availableClients = clients.filter(
    (c) => !trackingConfigs.some((tc) => tc.client_id === c.id),
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg">קודי מעקב</CardTitle>
            <CardDescription>
              צור קוד מעקב ייחודי לכל לקוח והטמע אותו באתר שלו
            </CardDescription>
          </div>
          <NewTrackingCodeDialog
            availableClients={availableClients}
            onCreateConfig={onCreateConfig}
            isCreating={isCreating}
          />
        </CardHeader>
      </Card>

      {trackingConfigs.length === 0 ? (
        <EmptyTrackingCodes />
      ) : (
        <div className="grid gap-4">
          {trackingConfigs.map((config) => {
            const embedCode = embedCodeFor(supabaseUrl, config.tracking_id);
            return (
              <TrackingConfigCard
                key={config.id}
                config={config}
                embedCode={embedCode}
                copied={copiedId === config.id}
                onCopy={() => copyCode(embedCode, config.id)}
                onViewDashboard={onViewDashboard}
              />
            );
          })}
        </div>
      )}

      <InstallInstructions />
    </div>
  );
}
