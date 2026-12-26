import React, { useEffect, useState } from 'react';
import { CHANNELS, LANGUAGE_SUGGESTIONS, channelLabels, getPreferenceOptions, previewPreference, setDefaultProvider,
  errorMessage, type Preference, type PreferenceInput, type SchedulePreference, type CalendarWindow,
  type EventPreference, type ChannelPreference, type PreferenceOptions, type Preview } from './api';

const weekdays = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const optional = (value: string) => value.trim() || null;

export function CalendarEditor({ value, change, label }: { value?: SchedulePreference | null;
  change: (value: SchedulePreference | null) => void; label: string }) {
  const edit = (kind: 'includes' | 'excludes', rows: CalendarWindow[]) => change({ ...value, [kind]: rows });
  return <div className="calendar-editor" aria-label={`${label} schedule`}>
    <p className="muted">Allowed windows intersect with parent preferences. Exclusions always win. All times use the subject’s time zone.</p>
    {(['includes', 'excludes'] as const).map(kind => <section key={kind} className="calendar-section">
      <div className="section-heading"><h4>{kind === 'includes' ? 'Include windows' : 'Exclude windows'}</h4>
        <button type="button" className="secondary" onClick={() => edit(kind, [...(value?.[kind] ?? []), { id: crypto.randomUUID() }])}>Add window</button></div>
      {!value?.[kind]?.length && <p className="muted">{kind === 'includes' ? 'All times, subject to parent restrictions and exclusions.' : 'No exclusions at this level.'}</p>}
      {(value?.[kind] ?? []).map((row, index) => {
        const update = (next: CalendarWindow) => edit(kind, value![kind]!.map((r, i) => i === index ? next : r));
        return <div className="calendar-row" key={row.id ?? index}>
          <div className="field-grid">
            {([['years', 'Years', 'Any year'], ['months', 'Months', '1–12'], ['daysOfMonth', 'Days of month', '1–31']] as const).map(([key, title, hint]) =>
              <label className="field" key={key}><span>{title}</span><input aria-label={`${label} ${kind} ${index + 1} ${title}`} placeholder={hint}
                pattern="[0-9 ]+(,[0-9 ]+)*" title="Enter whole numbers separated by commas" defaultValue={row[key]?.join(', ') ?? ''} onChange={e => {
                  const values = e.target.value.split(',').map(s => s.trim()).filter(Boolean).map(Number);
                  update({ ...row, [key]: values.length ? values : undefined });
                }}/><small>Comma-separated; blank means any.</small></label>)}
          </div>
          <div className="field spaced"><span>Weekdays — none selected means every day</span><div className="check-grid">
            {weekdays.map(day => <label key={day}><input type="checkbox" checked={row.daysOfWeek?.includes(day) ?? false} onChange={() => {
              const days = row.daysOfWeek?.includes(day) ? row.daysOfWeek.filter(d => d !== day) : [...(row.daysOfWeek ?? []), day];
              update({ ...row, daysOfWeek: days.length ? days : undefined });
            }}/>{day.slice(0, 3)}</label>)}
          </div></div>
          {!row.times?.length && <p className="muted">Whole day</p>}
          {(row.times ?? []).map((time, n) => <div className="time-row" key={n}>
            <label className="field"><span>Start</span><input type="time" required value={time.start} onChange={e => update({ ...row,
              times: row.times!.map((t, i) => i === n ? { ...t, start: e.target.value } : t) })}/></label>
            <label className="field"><span>End</span><input type="time" required value={time.end} onChange={e => update({ ...row,
              times: row.times!.map((t, i) => i === n ? { ...t, end: e.target.value } : t) })}/></label>
            <button type="button" className="secondary" onClick={() => { const times = row.times!.filter((_, i) => i !== n); update({ ...row, times: times.length ? times : undefined }); }}>Remove time</button>
          </div>)}
          <div className="button-row spaced"><button type="button" className="secondary" onClick={() => update({ ...row, times: [...(row.times ?? []), { start: '09:00', end: '18:00' }] })}>Add time range</button>
            <button type="button" className="danger" onClick={() => edit(kind, value![kind]!.filter((_, i) => i !== index))}>Remove window</button></div>
        </div>;
      })}
    </section>)}
  </div>;
}

export function PreferenceEditor({ initial, busy, submit, askSubject = false, footer }: {
  initial: Preference; busy: boolean; askSubject?: boolean; footer?: React.ReactNode;
  submit: (body: PreferenceInput, subjectId?: string) => void;
}) {
  const [draft, setDraft] = useState<PreferenceInput>(() => { const { subjectId: _subject, updatedAt: _updated, ...input } = initial; return input; });
  const [subject, setSubject] = useState(initial.subjectId);
  const [options, setOptions] = useState<PreferenceOptions>({ events: [], providers: [] });
  const [error, setError] = useState('');
  const [eventId, setEventId] = useState('');
  const [previewEvent, setPreviewEvent] = useState('');
  const [previewChannel, setPreviewChannel] = useState('EMAIL');
  const [previewAt, setPreviewAt] = useState(new Date().toISOString().slice(0, 16));
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  useEffect(() => { const abort = new AbortController(); void getPreferenceOptions(abort.signal).then(setOptions)
    .catch(e => { if (!abort.signal.aborted) setError(errorMessage(e)); }); return () => abort.abort(); }, []);
  const previewRequest = React.useRef(0);
  useEffect(() => {
    previewRequest.current++;
    setPreview(null);
    setPreviewBusy(false);
  }, [subject, draft, previewEvent, previewChannel, previewAt, options]);
  const update = (key: keyof PreferenceInput, value: unknown) => setDraft(d => ({ ...d, [key]: value }));
  const updateEvent = (id: string, value: EventPreference) => update('events', { ...draft.events, [id]: value });
  const updateChannel = (id: string, type: string, value: ChannelPreference) => updateEvent(id, { ...draft.events[id], channels: { ...draft.events[id]?.channels, [type]: value } });
  const language = (value: string | null | undefined, change: (value: string | null) => void, inherited: string) =>
    <label className="field"><span>Language</span><input list="preference-languages" value={value ?? ''} placeholder={inherited} onChange={e => change(optional(e.target.value))}/><small>Inherited: {inherited}</small></label>;
  return <form onSubmit={e => { e.preventDefault(); submit(draft, askSubject ? subject.trim() : undefined); }}>
    {error && <div role="alert" className="banner error">{error}</div>}
    <fieldset disabled={busy}>
      {askSubject && <label className="field"><span>Subject ID</span><input value={subject} onChange={e => setSubject(e.target.value)} required maxLength={255}/><small>Stable customer ID, not a delivery address.</small></label>}
      <h3>Subject preferences</h3>
      <label className="toggle-row"><input type="checkbox" checked={draft.optedOut} onChange={e => update('optedOut', e.target.checked)}/><span>Opt out of every event and channel</span></label>
      <div className="field-grid spaced">
        <label className="field"><span>Time zone</span><input value={draft.timeZone ?? ''} placeholder="Tenant default, then UTC" onChange={e => update('timeZone', optional(e.target.value))}/><small>For example Asia/Kolkata or America/New_York.</small></label>
        {language(draft.languagePref, v => update('languagePref', v), 'Tenant default')}
      </div>
      <CalendarEditor label="Subject" value={draft.schedulePref} change={v => update('schedulePref', v)}/>
      <details className="preference-scope" open={draft.legacyChannelOptOuts.length > 0}><summary>Global channel restrictions</summary><p className="muted">These restrictions also apply to future events.</p><div className="check-grid">
        {CHANNELS.map(c => <label key={c}><input type="checkbox" checked={draft.legacyChannelOptOuts.includes(c)} onChange={() => update('legacyChannelOptOuts', draft.legacyChannelOptOuts.includes(c) ? draft.legacyChannelOptOuts.filter(v => v !== c) : [...draft.legacyChannelOptOuts, c])}/>{channelLabels[c]} opt-out</label>)}
      </div></details>
      <h3 className="spaced">Event preferences</h3>
      <p className="muted">Choose an SDK-registered event. Derived events use their own preferences.</p>
      <div className="button-row"><select aria-label="Event to customize" value={eventId} onChange={e => setEventId(e.target.value)}><option value="">Choose an event</option>
        {options.events.filter(e => !draft.events[e.id]).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
        <button type="button" className="secondary" disabled={!eventId} onClick={() => { updateEvent(eventId, { channels: {} }); setPreviewEvent(eventId); setEventId(''); }}>Customize event</button></div>
      {Object.entries(draft.events).map(([id, event]) => {
        const name = options.events.find(e => e.id === id)?.name ?? event.eventName ?? id;
        const parentBlocked = draft.optedOut;
        return <details className="preference-scope" key={id} open>
          <summary>{name}</summary>
          {parentBlocked && <p className="banner">Blocked by subject opt-out.</p>}
          <label className="toggle-row"><input type="checkbox" checked={event.optedOut === true} onChange={e => updateEvent(id, { ...event, optedOut: e.target.checked })}/><span>Opt out of this event</span></label>
          {language(event.languagePref, v => updateEvent(id, { ...event, languagePref: v }), draft.languagePref ?? 'Tenant default')}
          <CalendarEditor label={name} value={event.schedulePref} change={v => updateEvent(id, { ...event, schedulePref: v })}/>
          <h4>Channels</h4>
          <div className="button-row">{CHANNELS.filter(c => !event.channels?.[c]).map(c => <button type="button" key={c} className="secondary" onClick={() => updateChannel(id, c, {})}>Customize {channelLabels[c]}</button>)}</div>
          {Object.entries(event.channels ?? {}).map(([type, channel]) => {
            const blocked = parentBlocked || event.optedOut || draft.legacyChannelOptOuts.includes(type);
            return <details key={type} className="preference-scope" open><summary>{channelLabels[type] ?? type}</summary>
              {blocked && <p className="banner">Delivery is blocked by a parent or global channel opt-out.</p>}
              <label className="toggle-row"><input type="checkbox" checked={channel.optedOut === true} onChange={e => updateChannel(id, type, { ...channel, optedOut: e.target.checked })}/><span>Opt out of this channel for {name}</span></label>
              {language(channel.languagePref, v => updateChannel(id, type, { ...channel, languagePref: v }), event.languagePref ?? draft.languagePref ?? 'Tenant default')}
              <div className="field-grid spaced"><label className="field"><span>Provider preference</span><select value={channel.providerPref?.configurationId ?? options.providers.find(p => p.channel === type && p.provider === channel.providerPref?.provider)?.id ?? ''} onChange={e => {
                const config = options.providers.find(p => p.id === e.target.value);
                updateChannel(id, type, { ...channel, providerPref: config ? { provider: config.provider, configurationId: config.id, mode: channel.providerPref?.mode ?? 'PREFER' } : null });
              }}><option value="">Tenant default</option>{options.providers.filter(p => p.channel === type && (p.enabled || p.id === channel.providerPref?.configurationId)).map(p =>
                <option key={p.id} value={p.id}>{p.provider}{!p.enabled ? ' (paused)' : p.defaultProvider ? ' (default)' : ''}</option>)}</select></label>
                {channel.providerPref && <label className="field"><span>If unavailable</span><select value={channel.providerPref.mode} onChange={e => updateChannel(id, type, { ...channel, providerPref: { ...channel.providerPref!, mode: e.target.value as 'PREFER' | 'REQUIRE' } })}>
                  <option value="PREFER">Use tenant default</option><option value="REQUIRE">Wait for this provider</option></select></label>}</div>
              <CalendarEditor label={`${name} ${type}`} value={channel.schedulePref} change={v => updateChannel(id, type, { ...channel, schedulePref: v })}/>
              <button type="button" className="secondary" onClick={() => { const channels = { ...event.channels }; delete channels[type]; updateEvent(id, { ...event, channels }); }}>Reset channel to inherited preferences</button>
            </details>;
          })}
          <button type="button" className="secondary" onClick={() => { const events = { ...draft.events }; delete events[id]; update('events', events); }}>Reset event to subject preferences</button>
        </details>;
      })}
      {CHANNELS.some(type => options.providers.filter(p => p.channel === type && p.enabled).length > 1) &&
      <details className="preference-scope"><summary>Tenant default providers</summary><p className="muted">Changes take effect immediately for all recipients who use the tenant default.</p>
        {CHANNELS.map(type => { const configs = options.providers.filter(p => p.channel === type && p.enabled); return configs.length > 1 && <label className="field" key={type}><span>{channelLabels[type]}</span>
          <select value={configs.find(p => p.defaultProvider)?.id ?? ''} onChange={e => { if (!e.target.value) return; void setDefaultProvider(e.target.value).then(() => getPreferenceOptions()).then(setOptions).catch(e => setError(errorMessage(e))); }}>
            <option value="">Choose a default</option>{configs.map(p => <option key={p.id} value={p.id}>{p.provider}</option>)}</select></label>; })}
      </details>}
      <section className="preference-preview"><h3>Preview delivery</h3><div className="field-grid">
        <label className="field"><span>Event</span><select value={previewEvent} onChange={e => setPreviewEvent(e.target.value)}><option value="">Choose an event</option>{options.events.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
        <label className="field"><span>Channel</span><select value={previewChannel} onChange={e => setPreviewChannel(e.target.value)}>{CHANNELS.map(c => <option key={c} value={c}>{channelLabels[c]}</option>)}</select></label>
        <label className="field"><span>Candidate time (UTC)</span><input type="datetime-local" value={previewAt} onChange={e => setPreviewAt(e.target.value)}/></label>
      </div><button type="button" className="secondary spaced" disabled={previewBusy || !subject.trim() || !previewEvent || !previewAt} onClick={() => {
        const request = ++previewRequest.current;
        setPreviewBusy(true); setError(''); setPreview(null);
        void previewPreference(subject.trim(), draft, previewEvent, previewChannel, new Date(`${previewAt}Z`).toISOString())
          .then(result => { if (request === previewRequest.current) setPreview(result); })
          .catch(e => { if (request === previewRequest.current) setError(errorMessage(e)); })
          .finally(() => { if (request === previewRequest.current) setPreviewBusy(false); });
      }}>{previewBusy ? 'Checking…' : 'Preview draft preferences'}</button>
        {preview && <div role="status" className="preview-result"><strong>{preview.allowed ? 'Delivery allowed' : preview.reason?.replaceAll('_', ' ').toLowerCase()}</strong>
          <p>Language: {preview.effective.language ?? 'Default'} ({preview.effective.languageSource.toLowerCase()}) · Time zone: {preview.effective.timeZone} · Provider: {preview.provider ?? 'Unavailable'}</p>
          {preview.nextAllowed && <p>Next allowed: {new Date(preview.nextAllowed).toLocaleString(undefined, { timeZone: preview.effective.timeZone, timeZoneName: 'short' })}</p>}
          {preview.reason === 'NO_WINDOW_IN_HORIZON' && <p>No window found before {new Date(preview.searchedUntil).toLocaleDateString()}. A later window may exist.</p>}
        </div>}
      </section>
      <datalist id="preference-languages">{LANGUAGE_SUGGESTIONS.map(tag => <option key={tag} value={tag}/>)}</datalist>
    </fieldset>
    <div className="form-footer">{footer ?? <span>Queued deliveries recheck the latest preferences.</span>}<button className="primary" disabled={busy}>{busy ? 'Saving…' : askSubject ? 'Add recipient' : 'Save preferences'}</button></div>
  </form>;
}
