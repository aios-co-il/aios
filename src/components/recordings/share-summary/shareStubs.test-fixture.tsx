/** Stand-ins for the share dialog's group picker, version picker and sender picker. */
import { out } from "./shareWorld.test-fixture";

/** The group picker: one button per group and one that clears the choice. */
export function GroupComboboxStub(props: {
  groups: Array<{ id: string; group_name: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div data-testid="groups" data-value={props.value}>
      {[...props.groups.map((g) => g.id), ""].map((id) => (
        <button
          key={id || "none"}
          type="button"
          data-testid="group-option"
          onClick={() => props.onChange(id)}
        >
          {id || "ללא"}
        </button>
      ))}
    </div>
  );
}

/** The version picker: buttons for each version and for the link switch. */
export function VersionPickerStub(props: {
  version: string;
  onVersionChange: (v: "short" | "full") => void;
  hasShort: boolean;
  includeLink: boolean;
  onIncludeLinkChange: (include: boolean) => void;
  tenantId: string;
  recordingId: string;
}) {
  return (
    <div
      data-testid="version"
      data-state={`${props.version}|${props.hasShort}|${props.includeLink}|${props.tenantId}|${props.recordingId}`}
    >
      <button
        type="button"
        data-testid="version-short"
        onClick={() => props.onVersionChange("short")}
      />
      <button
        type="button"
        data-testid="version-full"
        onClick={() => props.onVersionChange("full")}
      />
      <button
        type="button"
        data-testid="link-toggle"
        onClick={() => props.onIncludeLinkChange(!props.includeLink)}
      />
    </div>
  );
}

/** The sender picker: shows what it was given. */
export function SenderPickerStub(props: {
  choice: unknown;
  groups?: Array<unknown> | null;
  groupId?: string;
}) {
  return (
    <div
      data-testid="sender"
      data-groups={String(props.groups?.length ?? "none")}
      data-group={props.groupId}
    />
  );
}

const SENDER_CHOICE = {
  senders: [],
  pick: { sender: { integration_id: "line-1" } },
  choose: (id: string) => out.log.push(`choose ${id}`),
};

/** The sender choice hook: a fixed pick, logging the tenant it was asked for. */
export function SENDER_CHOICE_HOOK(tenantId: string | null | undefined) {
  void tenantId;
  return SENDER_CHOICE;
}
