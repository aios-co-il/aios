import { normalizeNotifyPhone } from "../carmen-notify-target.ts";

/** Whether the phone is one of a route's listed ones, compared in full international form. */
export function phoneListed(
  phone: string | null,
  listed: ReadonlyArray<string>,
): boolean {
  const sender = normalizeNotifyPhone(phone);
  if (!sender || sender.length < 9) {
    return false;
  }
  return listed.some((entry) => normalizeNotifyPhone(entry) === sender);
}
