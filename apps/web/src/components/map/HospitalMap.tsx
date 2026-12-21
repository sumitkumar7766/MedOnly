import { useEffect } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { Link } from 'react-router-dom';
import { ExternalLink, GitCompare, Navigation } from 'lucide-react';

export interface MapHospitalMarker {
  id: string;
  name: string;
  hospitalType?: string;
  locality?: string;
  city?: string;
  address?: string;
  latitude: number | null;
  longitude: number | null;
  distanceKm?: number | null;
  specialties?: string[];
  geolocationMetadata?: {
    source?: string;
    verified?: boolean;
  } | null;
}

const TILE_URL =
  import.meta.env.VITE_MAP_TILE_URL ||
  'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

const COMPARE_COLORS = ['#087B70', '#2563EB', '#7C3AED', '#EA580C'];

function makePinIcon(color: string, label?: string, active = false) {
  const size = active ? 38 : 30;
  const ring = active ? 'box-shadow:0 0 0 5px rgba(10,165,143,0.28),0 6px 16px rgba(0,0,0,0.28);' : 'box-shadow:0 4px 10px rgba(0,0,0,0.22);';
  return L.divIcon({
    className: 'medonly-map-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};color:#fff;font-weight:800;font-size:${active ? 13 : 11}px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;${ring}">${label || 'H'}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function makeOriginIcon() {
  return L.divIcon({
    className: 'medonly-origin-pin',
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:#2563EB;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,0.22);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function FitBounds({
  points,
  selectedPoint,
}: {
  points: Array<[number, number]>;
  selectedPoint?: [number, number] | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (selectedPoint) {
      map.flyTo(selectedPoint, Math.max(map.getZoom(), 14), { duration: 0.4 });
      return;
    }
    if (points.length === 1) {
      map.setView(points[0], 14);
    } else if (points.length > 1) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
    }
  }, [map, points, selectedPoint]);

  return null;
}

function MapClickPicker({
  onPick,
}: {
  onPick?: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      if (onPick) {
        onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      }
    },
  });
  return null;
}

export function HospitalMap({
  hospitals,
  selectedId,
  origin,
  onSelect,
  onToggleCompare,
  compareIds = [],
  compareMode = false,
  onPickLocation,
  heightClass = 'h-[480px]',
}: {
  hospitals: MapHospitalMarker[];
  selectedId?: string | null;
  origin?: { latitude: number; longitude: number } | null;
  onSelect?: (id: string) => void;
  onToggleCompare?: (id: string) => void;
  compareIds?: string[];
  compareMode?: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
  heightClass?: string;
}) {
  const validHospitals = hospitals.filter(
    (h) =>
      typeof h.latitude === 'number' &&
      typeof h.longitude === 'number' &&
      Number.isFinite(h.latitude) &&
      Number.isFinite(h.longitude),
  );

  const boundsPoints: Array<[number, number]> = validHospitals.map((h) => [
    h.latitude!,
    h.longitude!,
  ]);
  if (origin) boundsPoints.push([origin.latitude, origin.longitude]);

  const selectedHosp = selectedId ? validHospitals.find((h) => h.id === selectedId) : null;
  const selectedPoint: [number, number] | null = selectedHosp
    ? [selectedHosp.latitude!, selectedHosp.longitude!]
    : null;

  const defaultCenter: [number, number] = origin
    ? [origin.latitude, origin.longitude]
    : [23.225, 77.434]; // Default Bhopal, MP

  return (
    <div className={`relative w-full overflow-hidden rounded-3xl border border-[#172B3A]/10 bg-[#EFFAF6] shadow-sm ${heightClass}`}>
      <MapContainer
        center={defaultCenter}
        zoom={12}
        scrollWheelZoom
        className="h-full w-full z-0"
      >
        <TileLayer
          url={TILE_URL}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
        />
        <FitBounds points={boundsPoints} selectedPoint={selectedPoint} />
        {onPickLocation && <MapClickPicker onPick={onPickLocation} />}

        {origin && (
          <Marker position={[origin.latitude, origin.longitude]} icon={makeOriginIcon()}>
            <Popup>
              <div className="text-xs font-semibold text-[#172B3A]">
                Selected Origin Point
              </div>
            </Popup>
          </Marker>
        )}

        {validHospitals.map((h, idx) => {
          const active = h.id === selectedId;
          const isDemo = h.geolocationMetadata?.source === 'SYNTHETIC_DEMO';
          const isVerified = h.geolocationMetadata?.verified;
          const color = compareMode
            ? COMPARE_COLORS[idx % COMPARE_COLORS.length]
            : active
              ? '#087B70'
              : isVerified
                ? '#16A34A'
                : isDemo
                  ? '#D97706'
                  : '#0AA58F';
          const label = compareMode ? String(idx + 1) : isDemo ? 'D' : 'H';
          const directionsUrl = `https://www.openstreetmap.org/directions?to=${h.latitude}%2C${h.longitude}`;

          return (
            <Marker
              key={h.id}
              position={[h.latitude!, h.longitude!]}
              icon={makePinIcon(color, label, active)}
              eventHandlers={{
                click: () => onSelect?.(h.id),
              }}
            >
              <Popup>
                <div className="min-w-[210px] space-y-1.5 text-xs">
                  <div className="font-bold text-[#172B3A]">{h.name}</div>
                  <div className="text-[#6B7C85]">
                    {h.locality ? `${h.locality}, ` : ''}{h.city}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {isDemo && (
                      <span className="rounded-full bg-[#FEF4E4] px-2 py-0.5 text-[10px] font-bold text-[#9A6012]">
                        SYNTHETIC DEMO
                      </span>
                    )}
                    {isVerified && (
                      <span className="rounded-full bg-[#E6F7EF] px-2 py-0.5 text-[10px] font-bold text-[#1A7A50]">
                        LOCATION VERIFIED
                      </span>
                    )}
                    {typeof h.distanceKm === 'number' && (
                      <span className="rounded-full bg-[#EDF4FF] px-2 py-0.5 text-[10px] font-bold text-[#285CA8]">
                        {h.distanceKm} km straight-line
                      </span>
                    )}
                  </div>
                  {(h.specialties ?? []).length > 0 && (
                    <div className="text-[11px] text-[#6B7C85]">
                      {h.specialties!.slice(0, 3).join(' • ')}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to={`/hospitals/${h.id}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#087B70] hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" /> Details
                    </Link>
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
                    >
                      <Navigation className="h-3 w-3" /> Directions
                    </a>
                    {onToggleCompare && (
                      <button
                        type="button"
                        onClick={() => onToggleCompare(h.id)}
                        className="inline-flex items-center gap-1 font-semibold text-[#7C3AED] hover:underline cursor-pointer"
                      >
                        <GitCompare className="h-3 w-3" />
                        {compareIds.includes(h.id) ? 'Remove' : 'Compare'}
                      </button>
                    )}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
