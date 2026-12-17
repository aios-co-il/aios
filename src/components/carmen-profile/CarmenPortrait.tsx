import { isBuiltInSkinPortrait } from "@/lib/carmenSkinPortraits";
import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import { useSignedPortraitDisplay } from "@/hooks/useSignedPortraitDisplay";
import "./carmen-portrait.css";

export function CarmenPortrait({
  image = CARMEN_CHARACTER,
  name = "כרמן",
  custom = false,
  className = "",
  fallbackImage = CARMEN_CHARACTER,
  signedStorage,
}: {
  image?: string;
  name?: string;
  custom?: boolean;
  className?: string;
  /** Shown when a custom signed URL fails after one refresh attempt. */
  fallbackImage?: string;
  /** When set, a broken custom image triggers one forced re-sign for this storage path. */
  signedStorage?: { tenantId: string; path: string };
}) {
  const { src: resolvedSrc, onImgError } = useSignedPortraitDisplay({
    image,
    fallbackImage,
    signedStorage,
  });
  const isCustomFrame =
    custom &&
    resolvedSrc !== CARMEN_CHARACTER &&
    !isBuiltInSkinPortrait(resolvedSrc);

  return (
    <span
      className={`carmen-portrait ${isCustomFrame ? "is-custom" : ""} ${className}`}
      role="img"
      aria-label={name}
    >
      <span className="carmen-portrait-disc" />
      <span className="carmen-portrait-body">
        <img src={resolvedSrc} alt="" onError={onImgError} />
      </span>
      <span className="carmen-portrait-pop">
        <img src={resolvedSrc} alt="" onError={onImgError} />
      </span>
    </span>
  );
}
