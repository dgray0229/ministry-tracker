import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { MonthReport, ReturnVisit, ServiceLog, Territory } from '../store/useDataStore';

export interface BackupPayload {
  logs: ServiceLog[];
  returnVisits: ReturnVisit[];
  territories?: Territory[];
  monthReports?: Record<string, MonthReport>;
  leftoverMinutes?: number;
}

export async function exportBackupFile(filename: string, content: string, mimeType: string): Promise<void> {
  if (Platform.OS === 'web') {
    const element = document.createElement('a');
    const file = new Blob([content], { type: mimeType });
    element.href = URL.createObjectURL(file);
    element.download = filename;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    URL.revokeObjectURL(element.href);
    return;
  }

  const file = new File(Paths.document, filename);
  if (file.exists) file.delete();
  file.create();
  file.write(content);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
  }
}

export async function pickBackupJson(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    base64: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;

  const asset = result.assets[0];
  if (Platform.OS === 'web' && asset.file) {
    return asset.file.text();
  }
  const file = new File(asset.uri);
  return file.text();
}

export function parseBackupPayload(raw: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid JSON syntax. Ensure the backup code is copied correctly.');
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as BackupPayload).logs) || !Array.isArray((parsed as BackupPayload).returnVisits)) {
    throw new Error('Invalid backup format. Missing logs or returnVisits arrays.');
  }
  return parsed as BackupPayload;
}
