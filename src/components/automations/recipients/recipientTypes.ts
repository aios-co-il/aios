/** One place a WhatsApp step sends to. */
export type Recipient =
  | { type: "phone_field"; field: string }
  | { type: "phone_manual"; phone: string }
  | { type: "group_field"; field: string }
  | { type: "group_manual"; group_id: string }
  | { type: "contact_lookup"; entity: "lead" | "client"; id: string }
  | { type: "group_lookup"; group_id: string };

export const TYPE_LABELS: Record<Recipient["type"], string> = {
  phone_field: "טלפון – שדה דינמי",
  phone_manual: "טלפון – ידני",
  group_field: "קבוצה – שדה דינמי",
  group_manual: "קבוצה – מזהה ידני",
  contact_lookup: "איש קשר מה-CRM",
  group_lookup: "קבוצה מרשימה",
};

export function defaultForType(type: Recipient["type"]): Recipient {
  switch (type) {
    case "phone_field":
      return { type, field: "phone" };
    case "phone_manual":
      return { type, phone: "" };
    case "group_field":
      return { type, field: "group_chat_id" };
    case "group_manual":
      return { type, group_id: "" };
    case "contact_lookup":
      return { type, entity: "lead", id: "" };
    case "group_lookup":
      return { type, group_id: "" };
  }
}
