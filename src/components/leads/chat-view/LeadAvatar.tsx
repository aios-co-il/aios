/** Round initial of the lead, in its stage's color. */
export function LeadAvatar({
  name,
  color,
}: {
  name: string | null | undefined;
  color: string | undefined;
}) {
  return (
    <div
      className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0"
      style={{ backgroundColor: color || "hsl(var(--primary))" }}
    >
      {(name || "?")[0]}
    </div>
  );
}
