import { useEffect } from "react";
import { ADSENSE_PUBLISHER, ADSENSE_SCRIPT_ID, canShowPlaceAds } from "@/lib/adsense";

export function PlaceAdSense({ place, photoLoaded }: {
  place: { status: string; description: string | null };
  photoLoaded: boolean;
}) {
  const eligible = canShowPlaceAds(place, photoLoaded);
  useEffect(() => {
    if (!eligible || document.getElementById(ADSENSE_SCRIPT_ID)) return;
    const script = document.createElement("script");
    script.id = ADSENSE_SCRIPT_ID;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER}`;
    document.head.appendChild(script);
    // The root navigation guard replaces this document when leaving a place.
    // Removing only the script would leave Google's automatic ads running.
  }, [eligible]);
  return null;
}