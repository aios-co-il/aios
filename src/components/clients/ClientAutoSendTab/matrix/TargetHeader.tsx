import {
  AUTO_SEND_TARGET_LABELS,
  type ClientAutoSendTarget,
  MISSING_TARGET_HINTS,
} from "../clientAutoSendLabels";

/** A target's name, and why its switches are off limits when it is missing. */
export function TargetHeader({
  target,
  onCard,
}: {
  target: ClientAutoSendTarget;
  onCard: boolean;
}) {
  return (
    <th scope="col" className="p-2 text-center text-xs font-medium">
      {AUTO_SEND_TARGET_LABELS[target]}
      {!onCard && (
        <span className="block font-normal text-muted-foreground">
          {MISSING_TARGET_HINTS[target]}
        </span>
      )}
    </th>
  );
}
