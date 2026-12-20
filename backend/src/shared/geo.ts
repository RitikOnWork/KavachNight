/** Haversine great-circle distance in km. Good enough for "nearest responder"
 * and "nearest clinic" ranking without a paid routing API. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180
}

/** Straight-line ETA at a conservative urban-night average speed; deliberately
 * not presented as a real routing-API ETA (no key/vendor wired up yet). */
export function estimateEtaMinutes(km: number, avgSpeedKmh = 22): number {
  return Math.round((km / avgSpeedKmh) * 60)
}
