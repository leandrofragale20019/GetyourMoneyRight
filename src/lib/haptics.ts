/**
 * Vibration, wo verfügbar (Android/Chrome). iOS Safari unterstützt navigator.vibrate nicht –
 * dort bleibt es bei der visuellen Erfolgsanimation.
 */
export function haptic(pattern: number | number[] = 12) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* ignore */
  }
}
