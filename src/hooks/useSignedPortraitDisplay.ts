import { signProfileImage } from "@/lib/profileAvatars";
import { useCallback, useEffect, useState } from "react";

/** One forced re-sign on image error, then fallback for custom storage-backed portraits. */
export function useSignedPortraitDisplay({
  image,
  fallbackImage,
  signedStorage,
}: {
  image: string;
  fallbackImage: string;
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

  return {
    src: useFallback ? fallbackImage : displaySrc,
    onImgError,
  };
}
