/**
 * Cross-platform Notification Center & Looping Alarm Engine
 * Works on MacBook Chrome (Desktop Notification Center) and
 * Samsung S23 FE Android Chrome / PWA (ServiceWorker Notification Center + vibration).
 */

export type NotifPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationPermission(): NotifPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotifPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    const res = await Notification.requestPermission();
    return res;
  } catch {
    return Notification.permission;
  }
}

export async function showSystemNotification(opts: {
  title: string;
  body: string;
  tag: string;
  requireInteraction?: boolean;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const payload: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body: opts.body,
    tag: opts.tag,
    icon: './redant-192.png',
    badge: './redant-192.png',
    requireInteraction: opts.requireInteraction ?? false,
    renotify: true,
    vibrate: [250, 120, 250, 120, 400],
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(opts.title, payload);
        return true;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    new Notification(opts.title, payload);
    return true;
  } catch {
    return false;
  }
}

/** Looping Web Audio API alarm chime — plays continuously until stopped by Snooze / Shut Off */
class LoopingAlarmEngine {
  private timer: ReturnType<typeof setInterval> | null = null;
  private active = false;

  private beepOnce() {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const freqs = [880, 1174.66, 880];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.16);
        gain.gain.setValueAtTime(0.001, now + idx * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.16 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.15);
      });

      setTimeout(() => ctx.close().catch(() => {}), 800);

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([250, 100, 250]);
      }
    } catch {
      // Ignore autoplay errors prior to user gesture
    }
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.beepOnce();
    this.timer = setInterval(() => {
      if (!this.active) return;
      this.beepOnce();
    }, 2400);
  }

  stop() {
    this.active = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(0);
      } catch {
        // ignore
      }
    }
  }

  isActive() {
    return this.active;
  }
}

export const alarmEngine = new LoopingAlarmEngine();

/** Helper: return HH:MM string for a date offset by deltaMinutes */
export function formatHHMMOffset(date: Date, deltaMinutes: number): string {
  const shifted = new Date(date.getTime() + deltaMinutes * 60_000);
  return `${String(shifted.getHours()).padStart(2, '0')}:${String(shifted.getMinutes()).padStart(2, '0')}`;
}
