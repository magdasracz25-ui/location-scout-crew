export const ADSENSE_PUBLISHER = "ca-pub-3422941460497971";
export const ADSENSE_SCRIPT_ID = "nullzone-adsense";

// A conservative editorial gate, not a guarantee of Google's approval.
export function canShowPlaceAds(place: {
  status: string;
  description: string | null;
} | null | undefined, photoLoaded: boolean) {
  if (!place || place.status !== "approved" || !photoLoaded) return false;
  const words = place.description?.trim().split(/\s+/).filter(Boolean) ?? [];
  return words.length >= 100;
}