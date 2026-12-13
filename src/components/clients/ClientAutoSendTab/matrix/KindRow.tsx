import { Switch } from "@/components/ui/switch";
import {
  AUTO_SEND_KIND_LABELS,
  AUTO_SEND_TARGET_LABELS,
  CLIENT_AUTO_SEND_TARGETS,
  type ClientAutoSendKind,
  type ClientAutoSendTarget,
} from "../clientAutoSendLabels";
import {
  type ClientAutoSendOptIn,
  isAutoSendOn,
} from "../useClientAutoSendOptIns";
import type { ClientCardTargets } from "../useClientCardTargets";
import type { useSetClientAutoSend } from "../useSetClientAutoSend";

type SaveSwitch = ReturnType<typeof useSetClientAutoSend>;

/**
 * One kind's switches, one per target. A switch left on for a target the
 * card has since lost can still be turned off.
 */
export function KindRow({
  kind,
  optIns,
  card,
  editable,
  save,
}: {
  kind: ClientAutoSendKind;
  optIns: Array<ClientAutoSendOptIn>;
  card: ClientCardTargets;
  editable: boolean;
  save: SaveSwitch;
}) {
  return (
    <tr className="border-b last:border-0">
      <th scope="row" className="p-2 text-start font-normal">
        {AUTO_SEND_KIND_LABELS[kind]}
      </th>
      {CLIENT_AUTO_SEND_TARGETS.map((target) => {
        const checked = switchPosition(save, optIns, kind, target);
        return (
          <td key={target} className="p-2 text-center">
            <Switch
              aria-label={`${AUTO_SEND_KIND_LABELS[kind]}: ${AUTO_SEND_TARGET_LABELS[target]}`}
              checked={checked}
              disabled={
                !editable ||
                save.isPending ||
                (!checked && !card.targets[target])
              }
              onCheckedChange={(enabled) =>
                save.mutate({ client: card, kind, target, enabled })
              }
            />
          </td>
        );
      })}
    </tr>
  );
}

/** The saved position, or the one being saved for this switch. */
function switchPosition(
  save: SaveSwitch,
  optIns: Array<ClientAutoSendOptIn>,
  kind: ClientAutoSendKind,
  target: ClientAutoSendTarget,
): boolean {
  const saving = save.isPending ? save.variables : undefined;
  if (saving?.kind === kind && saving.target === target) {
    return saving.enabled;
  }
  return isAutoSendOn(optIns, kind, target);
}
