export function normalize(value?: string | null) {
  return (value ?? "").trim().toLowerCase();
}
