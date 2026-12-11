// Green API chat ids from what people store: a group link or id, a phone.

/** A group id: kept when it ends in @g.us, else the first "<digits>@g.us"
 * in the text, else its digits and dashes + "@g.us". */
export function groupChatId(link: string): string {
  const trimmed = link.trim();
  if (trimmed.endsWith("@g.us")) {
    return trimmed;
  }
  const match = trimmed.match(/([0-9-]+@g\.us)/);
  if (match) {
    return match[1];
  }
  const digits = trimmed.replace(/[^0-9-]/g, "");
  return digits ? digits + "@g.us" : trimmed;
}

/** A private chat id; a local 0-prefixed number becomes 972. */
export function phoneChatId(phone: string): string {
  let digits = phone.replace(/[^0-9]/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  if (digits.startsWith("0") && digits.length <= 10) {
    digits = "972" + digits.slice(1);
  }
  return digits + "@c.us";
}
