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

export default function YandexMapPicker({ value, onChange, distanceKm }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState('');
  const [locating, setLocating] = useState(false);

  const apiKey = process.env.NEXT_PUBLIC_YANDEX_MAPS_API_KEY || '';

  const updatePoint = (lat, lng, ymapsInstance = null) => {
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));

    if (markerRef.current) {
      markerRef.current.geometry.setCoordinates([cleanLat, cleanLng]);
    }
    if (mapRef.current) {
      mapRef.current.setCenter([cleanLat, cleanLng], 15, { duration: 250 });
    }

    onChange({ lat: cleanLat, lng: cleanLng, address: null });

    const ym = ymapsInstance || (typeof window !== 'undefined' ? window.ymaps : null);
    if (ym && typeof ym.geocode === 'function') {
      ym.geocode([cleanLat, cleanLng])
        .then((res) => {
          const firstGeo = res.geoObjects.get(0);
          const addr = firstGeo ? firstGeo.getAddressLine() : null;
          if (addr) {
            onChange({ lat: cleanLat, lng: cleanLng, address: addr });
          }
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    let cancelled = false;
    if (!containerRef.current) return;

    loadYandexMaps(apiKey)
      .then((ymaps) => {
        if (cancelled || !containerRef.current || mapRef.current) return;

        const initialCoords = value?.lat && value?.lng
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
            updatePoint(coords[0], coords[1], ymaps);
          }
        });

        map.events.add('click', (e) => {
          const coords = e.get('coords');
          if (Array.isArray(coords) && coords.length === 2) {
            updatePoint(coords[0], coords[1], ymaps);
          }
        });

        map.geoObjects.add(placemark);
        mapRef.current = map;
        markerRef.current = placemark;
        setMapReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setMapError('Xarita yuklanmadi (manzilni qo‘lda kiriting yoki GPS tugmasidan foydalaning).');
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
        updatePoint(pos.coords.latitude, pos.coords.longitude);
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
          Xaritadan aniq manzilni belgilang (yetkazish narxi masofaga qarab hisoblanadi)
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
