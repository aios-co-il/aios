import { isBuiltInSkinPortrait } from "@/lib/carmenSkinPortraits";
import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import { signProfileImage } from "@/lib/profileAvatars";
import { useCallback, useEffect, useState } from "react";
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
  const [displaySrc, setDisplaySrc] = useState(image);
  const [retriedSign, setRetriedSign] = useState(false);
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    setDisplaySrc(image);
    setRetriedSign(false);
    setUseFallback(false);
  }, [image, signedStorage?.tenantId, signedStorage?.path]);

  const onImgError = useCallback(() => {
    if (!signedStorage || retriedSign) {
      setUseFallback(true);
      setDisplaySrc(fallbackImage);
      return;
    }
    setRetriedSign(true);
    void signProfileImage(signedStorage.tenantId, signedStorage.path, {
      force: true,
    })
      .then((url) => {
        if (url) {
          setDisplaySrc(url);
          return;
        }
        setUseFallback(true);
        setDisplaySrc(fallbackImage);
      })
      .catch(() => {
        setUseFallback(true);
        setDisplaySrc(fallbackImage);
      });
  }, [signedStorage, retriedSign, fallbackImage]);

  const resolvedSrc = useFallback ? fallbackImage : displaySrc;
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
