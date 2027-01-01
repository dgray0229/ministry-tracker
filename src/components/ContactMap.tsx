import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import type { ReturnVisit } from '../store/useDataStore';
import { COLORS } from '../theme';
import { useSettingsStore } from '../store/useSettingsStore';
import { daysSinceVisit } from '../lib/ministry';

interface ContactMapProps {
  visits: ReturnVisit[];
  onSelect: (visit: ReturnVisit) => void;
}

function pinColor(visit: ReturnVisit): string {
  if (visit.isBibleStudy) return '#A855F7';
  const days = daysSinceVisit(visit);
  if (days === null || days >= 14) return '#F59E0B';
  return '#06B6D4';
}

export function ContactMap({ visits, onSelect }: ContactMapProps) {
  const { theme } = useSettingsStore();
  const currentColors = theme === 'dark' ? COLORS.dark : COLORS.light;
  const mapped = visits.filter((visit) => visit.latitude != null && visit.longitude != null);

  const region = useMemo(() => {
    if (mapped.length === 0) {
      return { latitude: 37.7749, longitude: -122.4194, latitudeDelta: 0.08, longitudeDelta: 0.08 };
    }
    const lats = mapped.map((visit) => visit.latitude as number);
    const lngs = mapped.map((visit) => visit.longitude as number);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    return {
      latitude: (minLat + maxLat) / 2,
      longitude: (minLng + maxLng) / 2,
      latitudeDelta: Math.max(0.02, (maxLat - minLat) * 1.6 || 0.04),
      longitudeDelta: Math.max(0.02, (maxLng - minLng) * 1.6 || 0.04),
    };
  }, [mapped]);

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
    <MapView style={styles.map} initialRegion={region} region={region}>
      {mapped.map((visit) => (
        <Marker
          key={visit.id}
          coordinate={{ latitude: visit.latitude as number, longitude: visit.longitude as number }}
          title={visit.name}
          description={visit.address}
          pinColor={pinColor(visit)}
          onPress={() => onSelect(visit)}
        />
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: {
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
});

export default ContactMap;
