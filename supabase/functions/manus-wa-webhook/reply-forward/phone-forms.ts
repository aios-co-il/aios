import { normalizeNotifyPhone } from "../../_shared/carmen-notify-target.ts";

/** The phone as digits the tables may hold it in: international, +, and Israeli local. */
export function phoneForms(phone: string): Array<string> {
  const full = normalizeNotifyPhone(phone) ?? phone;
  const local = full.startsWith("972") ? [`0${full.slice(3)}`] : [];
  return [full, `+${full}`, ...local];
}
