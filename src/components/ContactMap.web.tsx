import React, { useMemo } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { ReturnVisit } from '../store/useDataStore';
import { COLORS } from '../theme';
import { useSettingsStore } from '../store/useSettingsStore';
import { daysSinceVisit } from '../lib/ministry';

interface ContactMapProps {
  visits: ReturnVisit[];
  onSelect: (visit: ReturnVisit) => void;
}

export function ContactMap({ visits, onSelect }: ContactMapProps) {
  const { theme } = useSettingsStore();
  const currentColors = theme === 'dark' ? COLORS.dark : COLORS.light;
  const mapped = visits.filter((visit) => visit.latitude != null && visit.longitude != null);

  const html = useMemo(() => {
    const markers = mapped.map((visit) => ({
      id: visit.id,
      name: visit.name,
      address: visit.address,
      lat: visit.latitude,
      lng: visit.longitude,
      study: visit.isBibleStudy,
      days: daysSinceVisit(visit),
    }));
    const center = markers[0] ?? { lat: 37.7749, lng: -122.4194 };
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>html,body,#map{height:100%;margin:0;padding:0;}</style>
</head>
<body>
  <div id="map"></div>
  <script>
    const markers = ${JSON.stringify(markers)};
    const map = L.map('map').setView([${center.lat}, ${center.lng}], markers.length ? 13 : 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);
    const bounds = [];
    markers.forEach((marker) => {
      const color = marker.study ? '#A855F7' : ((marker.days === null || marker.days >= 14) ? '#F59E0B' : '#06B6D4');
      const pin = L.circleMarker([marker.lat, marker.lng], { radius: 9, color, fillColor: color, fillOpacity: 0.9 }).addTo(map);
      pin.bindPopup('<strong>' + marker.name + '</strong><br/>' + marker.address);
      pin.on('click', () => {
        window.parent.postMessage({ type: 'mytime-map-select', id: marker.id }, '*');
      });
      bounds.push([marker.lat, marker.lng]);
    });
    if (bounds.length > 1) map.fitBounds(bounds, { padding: [24, 24] });
  </script>
</body>
</html>`;
  }, [mapped]);

  React.useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'mytime-map-select') {
        const visit = visits.find((item) => item.id === event.data.id);
        if (visit) onSelect(visit);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [visits, onSelect]);

  if (mapped.length === 0) {
    return (
      <View style={[styles.empty, { borderColor: currentColors.glassBorder }]}>
        <Text style={{ color: currentColors.textSecondary, textAlign: 'center' }}>
          Add return visits with GPS coordinates to plot them on the map.
        </Text>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.mapFrame}>
        {/* Web fallback: real OpenStreetMap tiles with stored GPS pins */}
        {React.createElement('iframe', {
          title: 'Return visit map',
          srcDoc: html,
          style: { border: 0, width: '100%', height: 240, borderRadius: 20 },
        })}
      </View>
      <View style={styles.list}>
        {mapped.map((visit) => (
          <TouchableOpacity
            key={visit.id}
            onPress={() => onSelect(visit)}
            style={[styles.row, { borderColor: currentColors.glassBorder }]}
          >
            <Text style={{ color: currentColors.textPrimary, fontWeight: '700' }}>{visit.name}</Text>
            <Text style={{ color: currentColors.textSecondary, fontSize: 12 }}>{visit.address}</Text>
            <Text
              onPress={() =>
                Linking.openURL(`https://www.openstreetmap.org/?mlat=${visit.latitude}&mlon=${visit.longitude}#map=17/${visit.latitude}/${visit.longitude}`)
              }
              style={{ color: currentColors.accentCyan, fontSize: 12, marginTop: 4 }}
            >
              Open in maps
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapFrame: {
    height: 240,
    borderRadius: 20,
    overflow: 'hidden',
  },
  empty: {
    height: 180,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  list: {
    marginTop: 10,
    gap: 8,
  },
  row: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
});

export default ContactMap;
