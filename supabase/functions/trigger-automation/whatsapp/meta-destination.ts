/** Resolves a destination phone for Meta Cloud API (1:1 only — no groups). */
export function resolveMetaDestinationPhone(config: any, data: any): string {
  const phoneMode = config.phone_mode || "field";
  let raw = "";

  if (phoneMode === "manual" && config.manual_phone) {
    raw = String(config.manual_phone);
  } else if (
    (phoneMode === "field" || config.phone_field) &&
    config.phone_field &&
    data?.[config.phone_field]
  ) {
    raw = String(data[config.phone_field]);
  } else if (data?.phone) {
    raw = String(data.phone);
  } else if (data?.contact_phone) {
    raw = String(data.contact_phone);
  }

  if (!raw) {
    throw new Error("לא נמצא מספר טלפון לשליחה");
  }
  if (raw.includes("@g.us") || data?.contact_type === "group") {
    throw new Error(
      "Meta WhatsApp Cloud API אינו תומך בקבוצות. השתמשו ב-Green API / Manus לקבוצות.",
    );
  }

  const digits = raw.replace(/\D/g, "").replace(/^00/, "");
  if (!digits) {
    throw new Error("מספר הטלפון אינו תקין");
  }
  if (digits.startsWith("972")) {
    return digits;
  }
  if (digits.startsWith("0")) {
    return `972${digits.slice(1)}`;
  }
  if (digits.length === 9) {
    return `972${digits}`;
  }
  return digits;
}
