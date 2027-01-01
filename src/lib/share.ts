import { Platform, Share } from 'react-native';
import { showAlert } from './alerts';

export async function shareText(title: string, message: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      const webNavigator = globalThis.navigator as Navigator & {
        share?: (data: { title?: string; text?: string }) => Promise<void>;
        clipboard?: { writeText: (value: string) => Promise<void> };
      };
      if (webNavigator?.share) {
        await webNavigator.share({ title, text: message });
        return;
      }
      if (webNavigator?.clipboard?.writeText) {
        await webNavigator.clipboard.writeText(message);
        showAlert('Copied', 'Sharing is unavailable in this browser, so the text was copied.');
        return;
      }
      window.prompt('Copy this text', message);
      return;
    }
    await Share.share({ title, message });
  } catch (error: any) {
    if (error?.name === 'AbortError') return;
    showAlert('Share failed', error?.message || 'Unable to share this text.');
  }
}
