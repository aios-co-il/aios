import { cn } from "@/lib/utils";
import { usePersonaPicture } from "./usePersonaPicture";

/** A created character's own picture, once its link is signed. */
export function PersonaOwnPicture({
  path,
  className = "h-12 w-12 rounded-full",
}: {
  path: string;
  className?: string;
}) {
  const url = usePersonaPicture(path);
  return url ? (
    <img
      src={url}
      alt=""
      className={cn("bg-muted object-contain", className)}
    />
  ) : (
    <span className={cn("block bg-muted", className)} />
  );
}
