/**
 * Shared delivery distance & fee calculation (frontend preview + authoritative backend).
 * Uses Haversine distance in km from restaurant coordinates to customer delivery pin.
 */

export const TASHKENT_CENTER = { lat: 41.311081, lng: 69.240562 };

export const RESTAURANT_COORDS = {
  'burger-house': { lat: 41.326418, lng: 69.284546 }, // Amir Temur ko'chasi, 15 (Minor area)
  bellissimo: { lat: 41.321255, lng: 69.253059 }, // Navoiy shoh ko'chasi, 42
  'besh-qozon': { lat: 41.34557, lng: 69.284599 }, // Iftixor ko'chasi, 1 (Teleminora)
};

export const FREE_RADIUS_KM = 2.0;
export const EXTRA_FEE_PER_KM = 2500; // so'm per km beyond FREE_RADIUS_KM
export const MAX_DISTANCE_SURCHARGE = 50000; // cap extra distance surcharge

export function getRestaurantCoords(slug) {
  if (slug && RESTAURANT_COORDS[slug]) {
    return RESTAURANT_COORDS[slug];
  }
  return TASHKENT_CENTER;
}

export function isValidDeliveryCoords(lat, lng) {
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return false;
  // Reasonable bounding box covering Uzbekistan and neighboring areas
  return nLat >= 36 && nLat <= 46 && nLng >= 55 && nLng <= 75;
}

export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function calculateDeliveryFee({ baseFee = 10000, restaurantSlug = null, deliveryLat = null, deliveryLng = null }) {
  const cleanBase = Number.isFinite(Number(baseFee)) && Number(baseFee) >= 0 ? Number(baseFee) : 10000;

  if (!isValidDeliveryCoords(deliveryLat, deliveryLng)) {
    return {
      deliveryFee: cleanBase,
      distanceKm: null,
      calculatedByDistance: false,
    };
  }

  const origin = getRestaurantCoords(restaurantSlug);
  const distanceKm = calculateDistanceKm(origin.lat, origin.lng, Number(deliveryLat), Number(deliveryLng));

  let surcharge = 0;
  if (distanceKm > FREE_RADIUS_KM) {
    const extraKm = distanceKm - FREE_RADIUS_KM;
    surcharge = Math.round((extraKm * EXTRA_FEE_PER_KM) / 1000) * 1000;
    surcharge = Math.min(surcharge, MAX_DISTANCE_SURCHARGE);
  }

  return {
    deliveryFee: cleanBase + surcharge,
    distanceKm,
    calculatedByDistance: true,
  };
}
