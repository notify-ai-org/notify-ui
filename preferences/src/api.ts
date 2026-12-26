import { httpService, getPaginated, ApiError as SharedApiError, type PaginatedResponse } from '@notify-ui/shared';

export const CHANNELS = ['EMAIL', 'SMS', 'WHATSAPP', 'PUSH', 'WEBHOOK', 'IN_APP'] as const;
export const channelLabels: Record<string, string> = {
  EMAIL: 'Email', SMS: 'SMS', WHATSAPP: 'WhatsApp', PUSH: 'Push', WEBHOOK: 'Webhook', IN_APP: 'In-app',
};

export type CalendarWindow = { id?: string; years?: number[]; months?: number[]; daysOfWeek?: string[];
  daysOfMonth?: number[]; times?: { start: string; end: string }[] };
export type SchedulePreference = { includes?: CalendarWindow[]; excludes?: CalendarWindow[] };
export type ChannelPreference = { optedOut?: boolean | null; languagePref?: string | null;
  schedulePref?: SchedulePreference | null; providerPref?: { provider: string; mode: 'PREFER' | 'REQUIRE'; configurationId?: string | null } | null };
export type EventPreference = { optedOut?: boolean | null; languagePref?: string | null; schedulePref?: SchedulePreference | null;
  channels?: Record<string, ChannelPreference>; eventName?: string | null };
export type Preference = {
  subjectId: string; revision: number; optedOut: boolean; timeZone: string | null; languagePref: string | null;
  schedulePref: SchedulePreference | null; events: Record<string, EventPreference>;
  legacyChannelOptOuts: string[]; preferredChannel: string | null; updatedAt: string | null;
};
export type PreferenceInput = Omit<Preference, 'subjectId' | 'updatedAt'>;
export type PreferenceOptions = { events: { id: string; name: string }[];
  providers: { id: string; channel: string; provider: string; enabled: boolean; defaultProvider: boolean }[] };
export type Preview = { allowed: boolean; reason: string | null; nextAllowed: string | null; searchedUntil: string;
  provider: string | null; effective: { blockedReason: string | null; timeZone: string; language: string | null; languageSource: string };
  matchedRules: string[] };
export const emptyPreference = (subjectId = ''): Preference => ({
  subjectId, revision: -1, optedOut: false, timeZone: null, languagePref: null, schedulePref: null,
  events: {}, legacyChannelOptOuts: [], preferredChannel: null, updatedAt: null,
});

/** Suggestions only; any valid BCP 47 tag is accepted by the server. */
export const LANGUAGE_SUGGESTIONS = ['en', 'en-GB', 'es', 'es-MX', 'fr', 'de', 'it', 'pt-BR', 'nl', 'ar', 'hi', 'bn',
  'ta', 'te', 'mr', 'gu', 'kn', 'ml', 'ur', 'zh-CN', 'zh-TW', 'ja', 'ko', 'id', 'th', 'vi', 'tr', 'ru', 'pl', 'sw'];
export function languageLabel(tag: string): string {
  try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(tag) ?? tag; }
  catch { return tag; }
}

export class ApiError extends Error {
  constructor(public status: number, detail?: string) {
    super(status === 401 ? 'Your session has expired. Sign in to continue.'
      : status === 403 ? 'Your account does not have permission for this action.'
      : status === 400 ? detail || 'Check the preferences and try again.'
      : status === 412 ? 'Preferences changed. Refresh to load the latest version before saving.'
      : status === 428 ? 'A preference revision is required. Refresh and try again.'
      : status === 404 ? 'No preferences are recorded for this recipient.'
      : 'The request could not be completed. Please try again.');
  }
}

async function call<T>(run: () => Promise<T>): Promise<T> {
  try { return await run(); }
  catch (error) {
    // Validation messages come from the server; other statuses use fixed copy.
    if (error instanceof SharedApiError) throw new ApiError(error.status, error.message);
    throw error;
  }
}

const base = '/api/admin/v2/recipient-preferences';
export const preferencePath = (subjectId: string) => `${base}/${encodeURIComponent(subjectId)}`;
const options = { errorHandling: 'local' as const };

export const listPreferences = (query: string, page: number, signal?: AbortSignal) =>
  call(() => getPaginated<Preference>(base, { ...options, page, params: { q: query }, signal, ttlMs: 0 }));
export const savePreference = (subjectId: string, body: PreferenceInput) =>
  call(async () => (await httpService.put<Preference>(preferencePath(subjectId), { ...options, data: body, headers: { 'If-Match': `"${body.revision}"` }, successModal: null })).data);
export const deletePreference = (subjectId: string, revision: number) =>
  call(async () => { await httpService.delete(preferencePath(subjectId), { ...options, headers: { 'If-Match': `"${revision}"` }, successModal: null }); });

export const errorMessage = (error: unknown) => error instanceof ApiError
  ? error.message : 'Unable to connect. Check your connection and try again.';
export type { PaginatedResponse };

export const getPreferenceOptions = (signal?: AbortSignal) => call(async () =>
  await httpService.get<PreferenceOptions>('/api/admin/v2/recipient-preference-options', { ...options, signal, ttlMs: 0 }));
export const previewPreference = (subjectId: string, draft: PreferenceInput, eventId: string, channel: string, at: string) => call(async () =>
  (await httpService.post<Preview>(`${preferencePath(subjectId)}/preview`, { ...options,
    data: { draft, eventId, channel, at, horizonDays: 366 }, successModal: null })).data);
export const setDefaultProvider = (configurationId: string) => call(async () => {
  await httpService.put(`/api/admin/v2/recipient-preference-options/default-provider/${encodeURIComponent(configurationId)}`, { ...options, successModal: null });
});
