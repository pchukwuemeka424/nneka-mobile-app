import * as LocalAuthentication from 'expo-local-authentication';

/**
 * Unlock gate for highly sensitive screens. Uses biometrics or the device
 * passcode. If the device has no lock configured, the screen stays open
 * (the data is still protected by account auth + server-side encryption).
 */
export async function unlockSensitive(reason: string): Promise<{ ok: boolean; protectedByDevice: boolean }> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) {
      return { ok: true, protectedByDevice: false };
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: 'Cancel',
      disableDeviceFallback: false,
    });
    return { ok: result.success, protectedByDevice: true };
  } catch {
    return { ok: true, protectedByDevice: false };
  }
}
