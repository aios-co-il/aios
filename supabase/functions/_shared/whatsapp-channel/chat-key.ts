/** Canonical key for private-chat echo scoping (normalized phone digits). */
export function privateEchoChatKey(phoneOrJid: string): string {
  const trimmed = phoneOrJid.trim().toLowerCase();
  if (!trimmed) {
    return "";
  }
  const user = trimmed.includes("@") ? trimmed.split("@")[0] : trimmed;
  return user.replace(/\D/g, "");
}
