import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

export interface MobileMapHospital {
  id: string;
  name: string;
  locality?: string;
  city?: string;
  latitude?: number | null;
  longitude?: number | null;
  hospitalType?: string;
  distanceKm?: number | null;
  isDemo?: boolean;
  verified?: boolean;
}

const COMPARE_COLORS = ['#087B70', '#2563EB', '#7C3AED', '#EA580C'];

export function MobileHospitalMap({
  hospitals,
  selectedId,
  compareMode = false,
  height = 290,
  onSelect,
}: {
  hospitals: MobileMapHospital[];
  selectedId?: string | null;
  compareMode?: boolean;
  height?: number;
  onSelect?: (id: string) => void;
}) {
  const validHospitals = useMemo(
    () =>
      hospitals.filter(
        (h) =>
          typeof h.latitude === 'number' &&
          typeof h.longitude === 'number' &&
          Number.isFinite(h.latitude) &&
          Number.isFinite(h.longitude),
      ),
    [hospitals],
  );

  const html = useMemo(() => {
    const markersJson = JSON.stringify(
      validHospitals.map((h, idx) => ({
        id: h.id,
        name: h.name,
        subtitle: [h.locality, h.city].filter(Boolean).join(', '),
        lat: h.latitude,
        lng: h.longitude,
        color: compareMode
          ? COMPARE_COLORS[idx % COMPARE_COLORS.length]
          : h.id === selectedId
            ? '#087B70'
            : h.verified
              ? '#16A34A'
              : h.isDemo
                ? '#D97706'
                : '#0AA58F',
        label: compareMode ? String(idx + 1) : h.isDemo ? 'D' : 'H',
        distance: typeof h.distanceKm === 'number' ? `${h.distanceKm} km` : '',
        active: h.id === selectedId,
      })),
    );

    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: -apple-system, sans-serif; background: #EFFAF6; }
    .pin { display:flex; align-items:center; justify-content:center; border-radius:9999px; color:#fff; font-weight:800; border:2.5px solid #fff; box-shadow:0 3px 10px rgba(0,0,0,0.22); }
    .pin-active { box-shadow:0 0 0 5px rgba(10,165,143,0.3), 0 4px 12px rgba(0,0,0,0.25); }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const markers = ${markersJson};
    const map = L.map('map', { zoomControl: true }).setView([23.225, 77.434], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const bounds = [];
    markers.forEach((m) => {
      const size = m.active ? 34 : 28;
      const icon = L.divIcon({
        className: '',
        html: '<div class="pin ' + (m.active ? 'pin-active' : '') + '" style="width:' + size + 'px;height:' + size + 'px;background:' + m.color + ';font-size:' + (m.active ? 13 : 11) + 'px;">' + m.label + '</div>',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
      });
      const mk = L.marker([m.lat, m.lng], { icon }).addTo(map);
      mk.bindPopup('<strong>' + m.name + '</strong><br/>' + m.subtitle + (m.distance ? ' • ' + m.distance : ''));
      mk.on('click', () => {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'SELECT_HOSPITAL', id: m.id }));
        }
      });
      bounds.push([m.lat, m.lng]);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  </script>
</body>
</html>`;
  }, [validHospitals, selectedId, compareMode]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as { type?: string; id?: string };
      if (payload.type === 'SELECT_HOSPITAL' && payload.id && onSelect) {
        onSelect(payload.id);
      }
    } catch {
      // ignore malformed messages
    }
  };

  return (
    <View style={[s.wrapper, { height }]}>
      <WebView
        source={{ html }}
        style={s.webview}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        onMessage={handleMessage}
        scrollEnabled={false}
      />
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: {
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#EFFAF6',
    marginBottom: 12,
  },
  webview: {
    flex: 1,
    backgroundColor: '#EFFAF6',
  },
});
