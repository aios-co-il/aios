import {
  isUsableLidKey,
  manusGroupSenderCandidates,
} from "../../_shared/carmen-private-routing.ts";
import type { ManusEvent } from "../payload/normalize.ts";
import type { ManusLine } from "../turn/context.ts";

/** The group message's author as the payload names it, and the phone found for it. */
export type GroupAuthor = {
  authorRaw: string;
  authorPhone: string;
  /** The author's LID digits, when the author is an @lid. */
  lidDigitsForMap: string;
};

/** Reads the author, and resolves an @lid author from the payload or the learned map. */
export async function readGroupAuthor(
  { supabase, connectionUserId }: ManusLine,
  { payload, key, msgContainer }: ManusEvent,
  groupChatId: string,
): Promise<GroupAuthor> {
  // Extract the REAL sender phone from author/participant fields.
  // Falling back to fromRaw inside a group gives the group id (120363...@g.us) which is useless.
  const authorCandidates = [
    payload.author,
    payload.participant,
    payload.senderLid,
    key.participant,
    msgContainer?.participant,
    msgContainer?.author,
    // Manus sends bare digits here (no @), which the filter below dropped.
    ...manusGroupSenderCandidates(payload, groupChatId),
  ].filter((v): v is string => typeof v === "string" && v.includes("@"));
  // Prefer a real @c.us participant over an anonymous @lid author when both exist.
  const authorRaw =
    authorCandidates.find((c) => c.endsWith("@c.us")) ||
    authorCandidates.find((c) => !/@lid/i.test(c)) ||
    authorCandidates[0] ||
    "";
  let authorPhone = authorRaw ? authorRaw.split("@")[0].replace(/\D/g, "") : "";
  const lidDigitsForMap = /@lid/i.test(authorRaw)
    ? authorRaw.split("@")[0].replace(/\D/g, "")
    : "";

  // GROUP AUTHOR LID RESOLUTION — same layers as the private branch above.
  // The "כרמן" trigger comes from group MEMBERS, and members often arrive as
  // anonymous @lid authors; without resolution Carmen can't tell WHO in the
  // group is speaking. 1) real-phone payload fields → 2) learned wa_lid_map.
  // Payload resolutions are persisted so group traffic keeps teaching the map.
  if (/@lid/i.test(authorRaw) && isUsableLidKey(authorPhone)) {
    const lidDigits = authorPhone;
    const realCandidates = [
      payload.senderPn,
      payload.participantPn,
      payload.senderPhone,
      payload.senderNumber,
    ]
      .map((v: unknown) =>
        String(v || "")
          .split("@")[0]
          .replace(/\D/g, ""),
      )
      .filter(
        (d: string) => d && d.length >= 9 && d.length <= 15 && d !== lidDigits,
      );
    if (realCandidates.length > 0) {
      authorPhone = realCandidates[0];
      console.log("[manus-wa group] author LID resolved from payload field", {
        lid: lidDigits,
        phone: authorPhone,
      });
      supabase
        .from("wa_lid_map")
        .upsert(
          {
            lid: lidDigits,
            phone: authorPhone,
            connection_user_id: connectionUserId,
            source: "payload",
          },
          { onConflict: "lid" },
        )
        .then(
          () => {},
          () => {},
        );
    } else {
      const { data: knownLid } = await supabase
        .from("wa_lid_map")
        .select("phone")
        .eq("lid", lidDigits)
        .maybeSingle();
      if (knownLid?.phone) {
        authorPhone = String(knownLid.phone).replace(/\D/g, "");
        console.log("[manus-wa group] author LID resolved from learned map", {
          lid: lidDigits,
          phone: authorPhone,
        });
      }
    }
  }
  return { authorRaw, authorPhone, lidDigitsForMap };
}
