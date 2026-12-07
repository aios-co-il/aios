import { Unplug } from "lucide-react";
import { PulseDashboardTabTrigger } from "../PulseDashboardTabTrigger";

/** The pulse dashboard's "not connected" tab, with the clients it lists. */
export function PulseUnconnectedTabTrigger({ count }: { count: number }) {
  return (
    <PulseDashboardTabTrigger
      value="unconnected"
      icon={Unplug}
      label="לא מחוברות"
      count={count}
    />
  );
}
