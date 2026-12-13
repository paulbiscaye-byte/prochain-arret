// Distances à vol d'oiseau entre stations (Q6 : un intrus proche de la ligne).

/** Rayon moyen de la Terre, en mètres. */
const EARTH_RADIUS = 6_371_000;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Distance en mètres entre deux points (formule de haversine). */
export function distanceMeters(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}
