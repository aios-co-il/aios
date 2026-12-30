import type { DbClient } from "../supabase-clients.ts";
import { type AddressGender, toAddressGender } from "./address-gender.ts";

/** The caller's profile fields that shape how Carmen addresses them. */
interface CallerProfile {
  fullName: string | null;
  gender: AddressGender;
}

const ADDRESS_RULE: Record<"male" | "female" | "unknown", string> = {
  male: 'פני אליו בלשון זכר ("תבחר", "אתה רוצה").',
  female: 'פני אליה בלשון נקבה ("תבחרי", "את רוצה").',
  unknown:
    'המגדר לא ידוע: פני בלשון רבים או ניטרלית ("אפשר לבחור", "בחרו", "רוצים"). אסור לפנות בלשון נקבה או זכר יחיד, וגם לא לנחש מהשם.',
};

/**
 * The prompt line that tells Carmen how to address the user. Hebrew marks gender in every verb,
 * and the prompt is full of feminine imperatives meant for Carmen herself, so with no explicit
 * rule (or a guess from the name) she wrote to men in the feminine ("תעלי"). The profile's
 * gender decides; unknown is the plural. Always returned, also without a name.
 */
export function userAddressLine(
  fullName: string | null | undefined,
  gender: AddressGender,
): string {
  const name = (fullName ?? "").trim();
  const who = name ? `המשתמש בשיחה: ${name}. ` : "";
  // Agent-neutral: run-ai-agent also runs custom agents, not only Carmen.
  return `\n\n🙋 **פנייה למשתמש:** ${who}${ADDRESS_RULE[gender ?? "unknown"]} הוראות בלשון נקבה או זכר בפרומפט מופנות אלייך, הסוכן, לא למשתמש.`;
}

/**
 * The address line for the signed-in caller: their profile's name and gender. The profile name
 * wins over `requestName`, which some screens set to a label such as a department name; the
 * request name is used only when the profile has none.
 */
export async function callerAddressLine(
  db: Pick<DbClient, "from">,
  userId: string | null,
  requestName: string | null,
): Promise<string> {
  const caller = await callerProfile(db, userId);
  return userAddressLine(caller.fullName ?? requestName, caller.gender);
}

const SPOKEN_RULE: Record<AddressGender & string, string> = {
  male: 'מילים שנכתבות אותו דבר לזכר ולנקבה כתבי תמיד בניקוד זכר, כדי שיישמעו נכון: "שְׁלוֹמְךָ", "לְךָ", "אוֹתְךָ", "שֶׁלְּךָ", "אֵלֶיךָ", "אִתְּךָ".',
  female:
    'מילים שנכתבות אותו דבר לזכר ולנקבה כתבי תמיד בניקוד נקבה, כדי שיישמעו נכון: "שְׁלוֹמֵךְ", "לָךְ", "אוֹתָךְ", "שֶׁלָּךְ", "אֵלַיִךְ", "אִתָּךְ".',
};

/**
 * `callerAddressLine` for a voice call. Without vowels "שלומך" is read aloud in either gender, so
 * a man heard the feminine from a correct text; the rule has such words written with their vowels.
 */
export async function callerSpokenAddressLine(
  db: Pick<DbClient, "from">,
  userId: string,
): Promise<string> {
  const caller = await callerProfile(db, userId);
  const line = userAddressLine(caller.fullName, caller.gender);
  return caller.gender ? `${line} ${SPOKEN_RULE[caller.gender]}` : line;
}

/** The signed-in caller's name and address gender from their profile. */
async function callerProfile(
  db: Pick<DbClient, "from">,
  userId: string | null,
): Promise<CallerProfile> {
  if (!userId) {
    return { fullName: null, gender: null };
  }
  const { data, error } = await db
    .from("profiles")
    .select("full_name, gender")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    console.error("[user-address] caller profile lookup failed", error.message);
    return { fullName: null, gender: null };
  }
  return {
    fullName: data?.full_name ?? null,
    gender: toAddressGender(data?.gender),
  };
}
