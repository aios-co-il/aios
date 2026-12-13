import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deviceIcon, deviceLabel } from "../display";
import type { SessionSummary } from "../summarize";

/** Sessions per device type. */
export function DevicesCard({
  devices,
}: {
  devices: SessionSummary["devices"];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">מכשירים</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {devices.map((device) => (
            <div
              key={device.name}
              className="flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                {deviceIcon(device.name)}
                <span className="text-sm capitalize">
                  {deviceLabel(device.name)}
                </span>
              </div>
              <Badge variant="secondary">{device.value}</Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
