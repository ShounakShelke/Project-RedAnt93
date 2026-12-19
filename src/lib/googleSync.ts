/**
 * Google Identity Services (GIS) zero-backend OAuth2 helper
 * Syncs Today's Plan -> Google Tasks API
 * Syncs Reminders/Deadlines -> Google Calendar API (triggers phone alerts!)
 * Access tokens stay in memory ONLY (never persisted to localStorage).
 */

interface TokenClient {
  requestAccessToken: (opts?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (resp: { access_token?: string; error?: string; expires_in?: number }) => void;
  }) => TokenClient;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

let inMemoryAccessToken: string | null = null;
let tokenExpiresAt = 0;

const SCOPES = [
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/calendar.events',
].join(' ');

export function isGoogleConnected(): boolean {
  return Boolean(inMemoryAccessToken && Date.now() < tokenExpiresAt - 30_000);
}

export function disconnectGoogle() {
  inMemoryAccessToken = null;
  tokenExpiresAt = 0;
}

export function connectGoogleOAuth(clientId: string): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve) => {
    if (!clientId.trim()) {
      resolve({ ok: false, error: 'Enter your Google OAuth Client ID first.' });
      return;
    }
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      resolve({
        ok: false,
        error: 'Google Identity script not loaded yet. Check your internet connection.',
      });
      return;
    }
    try {
      const client = oauth2.initTokenClient({
        client_id: clientId.trim(),
        scope: SCOPES,
        callback: (resp) => {
          if (resp.error || !resp.access_token) {
            resolve({ ok: false, error: resp.error || 'OAuth authorization cancelled.' });
            return;
          }
          inMemoryAccessToken = resp.access_token;
          tokenExpiresAt = Date.now() + (resp.expires_in || 3600) * 1000;
          resolve({ ok: true });
        },
      });
      client.requestAccessToken({ prompt: '' });
    } catch (err) {
      resolve({ ok: false, error: err instanceof Error ? err.message : 'OAuth error.' });
    }
  });
}

export async function pushTaskToGoogle(
  title: string,
  notes?: string,
  dueIso?: string
): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (!isGoogleConnected() || !inMemoryAccessToken) {
    return { ok: false, error: 'Not connected to Google Tasks.' };
  }
  try {
    const body: Record<string, string> = { title };
    if (notes) body.notes = notes;
    if (dueIso) body.due = new Date(dueIso).toISOString();

    const res = await fetch('https://tasks.googleapis.com/tasks/v1/lists/@default/tasks', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${inMemoryAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      return { ok: false, error: `Google Tasks API ${res.status}` };
    }
    const json = (await res.json()) as { id?: string };
    return { ok: true, id: json.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}

export async function pushReminderToGoogleCalendar(
  label: string,
  remindTimeHHMM: string,
  dateIso?: string
): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (!isGoogleConnected() || !inMemoryAccessToken) {
    return { ok: false, error: 'Not connected to Google Calendar.' };
  }
  try {
    const baseDate = dateIso || new Date().toISOString().slice(0, 10);
    const [hh, mm] = remindTimeHHMM.split(':').map(Number);
    const start = new Date(`${baseDate}T00:00:00`);
    start.setHours(hh || 9, mm || 0, 0, 0);
    const end = new Date(start.getTime() + 15 * 60 * 1000);

    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${inMemoryAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: `🐜 ${label}`,
        description: 'Synced from Project RedAnt93',
        start: { dateTime: start.toISOString(), timeZone: tz },
        end: { dateTime: end.toISOString(), timeZone: tz },
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'popup', minutes: 0 },
            { method: 'popup', minutes: 10 },
          ],
        },
      }),
    });
    if (!res.ok) {
      return { ok: false, error: `Google Calendar API ${res.status}` };
    }
    const json = (await res.json()) as { id?: string };
    return { ok: true, id: json.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}

export function buildGoogleCalendarQuickAddUrl(label: string, remindTimeHHMM: string): string {
  const today = new Date();
  const [hh, mm] = remindTimeHHMM.split(':').map(Number);
  const start = new Date(today);
  start.setHours(hh || 9, mm || 0, 0, 0);
  const end = new Date(start.getTime() + 15 * 60 * 1000);
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: label,
    details: 'Created in Project RedAnt93',
    dates: `${fmt(start)}/${fmt(end)}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
