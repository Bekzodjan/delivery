import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { TASHKENT_CENTER } from '@/lib/deliveryPricing';

let yandexScriptPromise = null;

function loadYandexMaps(apiKey) {
  if (typeof window === 'undefined') return Promise.reject(new Error('SSR'));
  if (window.ymaps && typeof window.ymaps.ready === 'function') {
    return new Promise((resolve) => window.ymaps.ready(() => resolve(window.ymaps)));
  }
  if (yandexScriptPromise) return yandexScriptPromise;

  yandexScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const keyParam = apiKey ? `apikey=${encodeURIComponent(apiKey)}&` : '';
    script.src = `https://api-maps.yandex.ru/2.1/?${keyParam}lang=uz_UZ`;
    script.async = true;
    script.onload = () => {
      if (window.ymaps && typeof window.ymaps.ready === 'function') {
        window.ymaps.ready(() => resolve(window.ymaps));
      } else {
        reject(new Error('Yandex Maps yuklanmadi'));
      }
    };
    script.onerror = () => reject(new Error('Yandex Maps skriptini yuklab bo‘lmadi'));
    document.head.appendChild(script);
  });

  return yandexScriptPromise;
}

async function nominatimReverse(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&accept-language=uz,ru`
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data) return null;
    const addr = data.address || {};
    const parts = [addr.road || addr.neighbourhood || addr.suburb, addr.house_number].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : data.display_name?.split(',').slice(0, 3).join(', ') || null;
  } catch {
    return null;
  }
}

/**
 * Search address suggestions in Uzbekistan (Yandex Geocoder primary, Nominatim fallback).
 * Returns array of { label, sublabel, address, lat, lng }.
 */
export async function searchAddressSuggestions(query) {
  const clean = String(query || '').trim();
  if (clean.length < 3) return [];

  // 1. Try Yandex Geocoder if loaded
  if (typeof window !== 'undefined' && window.ymaps && typeof window.ymaps.geocode === 'function') {
    try {
      const searchStr = clean.toLowerCase().includes('toshkent') || clean.toLowerCase().includes('ташкент')
        ? clean
        : `Toshkent, ${clean}`;
      const res = await window.ymaps.geocode(searchStr, { results: 5 });
      const items = [];
      res.geoObjects.each((geo) => {
        const coords = geo.geometry.getCoordinates();
        if (Array.isArray(coords) && coords.length === 2) {
          const fullAddress = geo.getAddressLine ? geo.getAddressLine() : geo.properties.get('text');
          const name = geo.properties.get('name') || fullAddress;
          const desc = geo.properties.get('description') || '';
          items.push({
            label: name,
            sublabel: desc,
            address: fullAddress || name,
            lat: Number(coords[0].toFixed(6)),
            lng: Number(coords[1].toFixed(6)),
          });
        }
      });
      if (items.length > 0) return items;
    } catch {
      // Fall through to Nominatim
    }
  }

  // 2. Fallback: OpenStreetMap Nominatim scoped to Uzbekistan
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&countrycodes=uz&limit=5&addressdetails=1&accept-language=uz,ru&q=${encodeURIComponent(clean)}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map((item) => {
      const parts = String(item.display_name || '').split(',').map((s) => s.trim());
      return {
        label: parts.slice(0, 2).join(', ') || item.display_name,
        sublabel: parts.slice(2, 4).join(', '),
        address: parts.slice(0, 3).join(', ') || item.display_name,
        lat: Number(parseFloat(item.lat).toFixed(6)),
        lng: Number(parseFloat(item.lon).toFixed(6)),
      };
    });
  } catch {
    return [];
  }
}

export default function YandexMapPicker({ value, onChange, distanceKm }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState('');
  const [locating, setLocating] = useState(false);

  const apiKey = process.env.NEXT_PUBLIC_YANDEX_MAPS_API_KEY || '';

  const updatePointFromMap = async (lat, lng, ymapsInstance = null) => {
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));

    if (markerRef.current) {
      markerRef.current.geometry.setCoordinates([cleanLat, cleanLng]);
    }
    if (mapRef.current) {
      mapRef.current.setCenter([cleanLat, cleanLng], 15, { duration: 250 });
    }

    onChange({ lat: cleanLat, lng: cleanLng, address: null });

    let resolvedAddress = null;
    const ym = ymapsInstance || (typeof window !== 'undefined' ? window.ymaps : null);
    if (ym && typeof ym.geocode === 'function') {
      try {
        const res = await ym.geocode([cleanLat, cleanLng]);
        const firstGeo = res.geoObjects.get(0);
        if (firstGeo && typeof firstGeo.getAddressLine === 'function') {
          resolvedAddress = firstGeo.getAddressLine();
        }
      } catch {
        // fallback below
      }
    }

    if (!resolvedAddress) {
      resolvedAddress = await nominatimReverse(cleanLat, cleanLng);
    }

    if (resolvedAddress) {
      onChange({ lat: cleanLat, lng: cleanLng, address: resolvedAddress });
    }
  };

  // Sync external coordinate changes (e.g. when user picks an address suggestion) to the map
  useEffect(() => {
    if (!mapReady || !value?.lat || !value?.lng) return;
    const coords = [value.lat, value.lng];
    if (markerRef.current) {
      markerRef.current.geometry.setCoordinates(coords);
    }
    if (mapRef.current) {
      mapRef.current.setCenter(coords, 15, { duration: 250 });
    }
  }, [mapReady, value?.lat, value?.lng]);

  useEffect(() => {
    let cancelled = false;
    if (!containerRef.current) return;

    loadYandexMaps(apiKey)
      .then((ymaps) => {
        if (cancelled || !containerRef.current || mapRef.current) return;

        const initialCoords =
          value?.lat && value?.lng
            ? [value.lat, value.lng]
            : [TASHKENT_CENTER.lat, TASHKENT_CENTER.lng];

        const map = new ymaps.Map(containerRef.current, {
          center: initialCoords,
          zoom: 13,
          controls: ['zoomControl'],
        });

        const placemark = new ymaps.Placemark(
          initialCoords,
          { hintContent: 'Yetkazish manzili' },
          { draggable: true, preset: 'islands#redDotIcon' }
        );

        placemark.events.add('dragend', () => {
          const coords = placemark.geometry.getCoordinates();
          if (Array.isArray(coords) && coords.length === 2) {
            updatePointFromMap(coords[0], coords[1], ymaps);
          }
        });

        map.events.add('click', (e) => {
          const coords = e.get('coords');
          if (Array.isArray(coords) && coords.length === 2) {
            updatePointFromMap(coords[0], coords[1], ymaps);
          }
        });

        map.geoObjects.add(placemark);
        mapRef.current = map;
        markerRef.current = placemark;
        setMapReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setMapError('Xarita yuklanmadi (manzilni kiriting — tavsiyalar avtomatik chiqadi).');
        }
      });

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      alert('Brauzeringiz geolokatsiyani qo‘llab-quvvatlamaydi.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        updatePointFromMap(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setLocating(false);
        alert('Joylashuvni aniqlab bo‘lmadi. Brauzer ruxsatini tekshiring.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-[#748079] inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#f35c2b]" />
          Xaritadan belgilang yoki quyida manzil yozing
        </span>
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#e9ede9] bg-[#f7f8f5] hover:bg-[#ebf4ec] text-[12px] font-semibold text-[#237451] transition disabled:opacity-50"
        >
          <Navigation className="w-3.5 h-3.5" />
          {locating ? 'Aniqlanmoqda...' : 'Mening joylashuvim'}
        </button>
      </div>

      <div className="relative w-full h-[220px] rounded-[14px] overflow-hidden border border-[#e9ede9] bg-[#f7f8f5]">
        <div ref={containerRef} className="w-full h-full" />
        {!mapReady && !mapError && (
          <div className="absolute inset-0 flex items-center justify-center text-[13px] text-[#748079] bg-[#f7f8f5]">
            Yandex xarita yuklanmoqda...
          </div>
        )}
        {mapError && (
          <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-[12px] text-[#748079] bg-[#f7f8f5]">
            {mapError}
          </div>
        )}
      </div>

      {value?.lat && value?.lng && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] bg-[#ebf4ec] text-[#237451] px-3 py-2 rounded-[10px] font-medium">
          <span>
            Joylashuv belgilandi ({value.lat.toFixed(4)}, {value.lng.toFixed(4)})
          </span>
          {distanceKm !== null && distanceKm !== undefined && (
            <span className="font-bold">Masofa: ~{distanceKm} km</span>
          )}
        </div>
      )}
    </div>
  );
}
