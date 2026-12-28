import { knownPhoneNote, type MemberPhone } from "./useMemberPhones";

/** One row of the list of who reaches a Claude connection. */
export type AccessRow = {
  /** The member; null for an allowed phone that is no member's. */
  userId: string | null;
  name: string;
  isOwner: boolean;
  /** Null when AIOS holds no phone for the member. */
  phone: string | null;
  /** Whether an admin already approved the phone as the member's. */
  approved: boolean;
  /** Where a phone that is not approved yet is from. */
  note: string | null;
};

/** The same phone, whichever way it is written: 050… and 97250… */
export function samePhone(a: string, b: string): boolean {
  return fullPhone(a) === fullPhone(b);
}

/** With the country code, as carmen_normalize_staff_phone writes it. */
function fullPhone(phone: string): string {
  return phone.replace(/\D/g, "").replace(/^0?([5-9]\d{8})$/, "972$1");
}

/** Every member with their phone, then the allowed phones that are no member's. */
export function accessRows(
  members: ReadonlyArray<MemberPhone>,
  allowed: ReadonlyArray<string>,
): Array<AccessRow> {
  const rows = members.map((m) => ({
    userId: m.user_id,
    name: m.full_name || m.email || "משתמש ללא שם",
    isOwner: m.is_owner,
    phone: m.phone ?? m.known_phone,
    approved: m.phone !== null,
    note: m.phone === null && m.known_phone ? knownPhoneNote(m) : null,
  }));
  const others = allowed.filter(
    (phone) => !rows.some((row) => row.phone && samePhone(row.phone, phone)),
  );
  return [
    ...rows,
    ...others.map((phone) => ({
      userId: null,
      name: "מספר שלא רשום אצל חבר בארגון",
      isOwner: false,
      phone,
      approved: false,
      note: null,
    })),
  ];
}
