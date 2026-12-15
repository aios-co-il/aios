// The new client row: a copy of the source without its identity, timestamps
// and unique chat keys, under the new name.

/** The row to insert for a copy of `source` named `newName`. */
export function copyClientRow(
  source: Record<string, any>,
  newName: string,
): Record<string, any> {
  const {
    id: _id,
    created_at: _ca,
    updated_at: _ua,
    manychat_subscriber_id: _mc,
    whatsapp_group_id: _wg,
    whatsapp_avatar_url: _wa,
    ...rest
  } = source;
  return {
    ...rest,
    name: newName.trim(),
    manychat_subscriber_id: null,
    whatsapp_group_id: null,
    whatsapp_avatar_url: null,
  };
}
