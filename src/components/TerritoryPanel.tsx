import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { GlassCard } from './GlassCard';
import { GlassButton } from './GlassButton';
import { GlassInput } from './GlassInput';
import { COLORS } from '../theme';
import { useDataStore, DoorStatus, Territory } from '../store/useDataStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { confirmAction, showAlert } from '../lib/alerts';

const DOOR_STATUSES: { id: DoorStatus; label: string }[] = [
  { id: 'unworked', label: 'Unworked' },
  { id: 'not-at-home', label: 'Not at home' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'do-not-call', label: 'Do not call' },
];

export function TerritoryPanel() {
  const { theme } = useSettingsStore();
  const currentColors = theme === 'dark' ? COLORS.dark : COLORS.light;
  const { territories, addTerritory, addStreet, addDoor, updateDoor, deleteTerritory } = useDataStore();
  const [name, setName] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [streetName, setStreetName] = useState('');
  const [doorLabel, setDoorLabel] = useState('');
  const [streetId, setStreetId] = useState<string | null>(null);

  const selected: Territory | undefined = territories.find((item) => item.id === selectedId);

  const notAtHomeCount = (territory: Territory) =>
    territory.streets.reduce(
      (sum, street) => sum + street.doors.filter((door) => door.status === 'not-at-home').length,
      0
    );

  return (
    <View>
      <GlassCard style={styles.card}>
        <Text style={[styles.title, { color: currentColors.textPrimary }]}>Personal territories</Text>
        <Text style={[styles.desc, { color: currentColors.textSecondary }]}>
          Keep a simple notebook of streets, doors, not-at-homes, and do-not-calls.
        </Text>
        <GlassInput placeholder="Territory name" value={name} onChangeText={setName} style={{ marginBottom: 10 }} />
        <GlassButton
          title="Add territory"
          variant="accent"
          onPress={async () => {
            if (!name.trim()) {
              showAlert('Required', 'Enter a territory name.');
              return;
            }
            await addTerritory(name.trim());
            setName('');
          }}
        />
      </GlassCard>

      {territories.length === 0 ? (
        <Text style={[styles.empty, { color: currentColors.textSecondary }]}>
          No personal territories yet. Add one to start marking doors.
        </Text>
      ) : (
        territories.map((territory) => (
          <TouchableOpacity key={territory.id} onPress={() => setSelectedId(territory.id)}>
            <GlassCard style={styles.card}>
              <Text style={[styles.itemTitle, { color: currentColors.textPrimary }]}>{territory.name}</Text>
              <Text style={{ color: currentColors.textSecondary, fontSize: 12 }}>
                {territory.streets.length} {territory.streets.length === 1 ? 'street' : 'streets'} · {notAtHomeCount(territory)} not-at-home{notAtHomeCount(territory) === 1 ? '' : 's'}
              </Text>
            </GlassCard>
          </TouchableOpacity>
        ))
      )}

      {selected ? (
        <GlassCard style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[styles.title, { color: currentColors.textPrimary }]}>{selected.name}</Text>
            <TouchableOpacity onPress={() => setSelectedId(null)}>
              <Text style={{ color: currentColors.accentPurple, fontWeight: '600' }}>Close</Text>
            </TouchableOpacity>
          </View>

          <GlassInput
            placeholder="Street name"
            value={streetName}
            onChangeText={setStreetName}
            style={{ marginBottom: 8 }}
          />
          <GlassButton
            title="Add street"
            variant="secondary"
            onPress={async () => {
              if (!streetName.trim()) return;
              await addStreet(selected.id, streetName.trim());
              setStreetName('');
            }}
          />

          {selected.streets.map((street) => (
            <View key={street.id} style={[styles.street, { borderColor: currentColors.glassBorder }]}>
              <Text style={[styles.itemTitle, { color: currentColors.textPrimary }]}>{street.name}</Text>
              <GlassInput
                placeholder="Door / apartment"
                value={streetId === street.id ? doorLabel : ''}
                onChangeText={(value) => {
                  setStreetId(street.id);
                  setDoorLabel(value);
                }}
                style={{ marginVertical: 8 }}
              />
              <GlassButton
                title="Add door"
                variant="secondary"
                onPress={async () => {
                  if (!doorLabel.trim()) return;
                  await addDoor(selected.id, street.id, doorLabel.trim());
                  setDoorLabel('');
                }}
              />
              {street.doors.map((door) => (
                <View key={door.id} style={styles.doorRow}>
                  <Text style={{ color: currentColors.textPrimary, flex: 1 }}>{door.label}</Text>
                  <View style={styles.statusRow}>
                    {DOOR_STATUSES.map((status) => (
                      <TouchableOpacity
                        key={status.id}
                        onPress={() => updateDoor(selected.id, street.id, door.id, { status: status.id })}
                        style={[
                          styles.statusChip,
                          {
                            borderColor: currentColors.glassBorder,
                            backgroundColor: door.status === status.id ? currentColors.accentPurple : 'transparent',
                          },
                        ]}
                      >
                        <Text style={{ color: door.status === status.id ? '#FFF' : currentColors.textSecondary, fontSize: 10 }}>
                          {status.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          ))}

          <TouchableOpacity
            onPress={() =>
              confirmAction('Delete territory', 'Remove this personal territory notebook?', async () => {
                await deleteTerritory(selected.id);
                setSelectedId(null);
              }, 'Delete')
            }
            style={{ marginTop: 16 }}
          >
            <Text style={{ color: '#EF4444', textAlign: 'center' }}>Delete territory</Text>
          </TouchableOpacity>
        </GlassCard>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
    padding: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  desc: {
    fontSize: 12,
    marginBottom: 12,
  },
  empty: {
    textAlign: 'center',
    marginBottom: 16,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  street: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  doorRow: {
    marginTop: 10,
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  statusChip: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
});

export default TerritoryPanel;
