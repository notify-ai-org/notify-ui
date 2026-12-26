import React, { useEffect, useRef, useState } from 'react';
import { BellOff, Check, ChevronRight, Moon, Plus, RefreshCw, Search, ShieldCheck, Trash2, UserRound, X } from 'lucide-react';
import { PaginationControls, PortalSidebar, portalHref } from '@notify-ui/shared';
import { Provider as ReduxProvider } from 'react-redux';
import { channelLabels, emptyPreference, languageLabel, type Preference } from './api';
import { PreferenceEditor as PreferenceForm } from './PreferenceEditor';
import { store, useAppDispatch, useAppSelector } from './store';
import { loadPreferences, mutatePreference, preferencesActions } from './store/preferencesSlice';
import './styles.css';

const date = (value?: string | null) => value ? new Date(value).toLocaleString() : '—';
const summary = (p: Preference) => p.optedOut ? 'All notifications paused'
  : [p.legacyChannelOptOuts?.length ? `No ${p.legacyChannelOptOuts.map(c => channelLabels[c] ?? c).join(', ')}` : '',
    Object.keys(p.events ?? {}).length ? `${Object.keys(p.events).length} event preference${Object.keys(p.events).length === 1 ? '' : 's'}` : '',
    p.languagePref ? languageLabel(p.languagePref) : ''].filter(Boolean).join(' · ') || 'Inherited preferences';

// The wrapper also supplies Redux when the dev shell imports this portal directly.
export default function App() {
  return <ReduxProvider store={store}><PreferencesPortal /></ReduxProvider>;
}

function PreferencesPortal() {
  const dispatch = useAppDispatch();
  const { records, selected, query, page, totalPages, totalElements, loading, busy, error, notice, revision } =
    useAppSelector(state => state.preferences);
  const [search, setSearch] = useState(query);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => { if (search !== query) dispatch(preferencesActions.setQuery(search)); }, 250);
    return () => clearTimeout(timer);
  }, [dispatch, search, query]);
  useEffect(() => {
    const controller = new AbortController();
    void dispatch(loadPreferences(controller.signal));
    return () => controller.abort();
  }, [dispatch, query, page]);

  return <div className="app-shell preferences-portal">
    <PortalSidebar />
    <header className="topbar"><div className="breadcrumb">Workspace <ChevronRight size={13}/> Delivery <ChevronRight size={13}/> <strong>Recipient preferences</strong></div></header>
    <main className="main-content">
      <div className="page-heading"><div><div className="eyebrow">DELIVERY CONTROL</div><h1>Recipient preferences<span>.</span></h1><p>Control consent, language, providers and delivery windows for every recipient.</p></div>
        <button className="primary" disabled={busy} onClick={() => setCreating(true)}><Plus size={16}/> Add recipient</button></div>
      {error && !creating && !removing && <div role="alert" className="banner error">{error}<a href={portalHref('login')}>Sign in</a><button onClick={() => dispatch(preferencesActions.clearError())} aria-label="Dismiss error"><X size={15}/></button></div>}
      {notice && <div role="status" className="banner success"><Check size={16}/>{notice}<button onClick={() => dispatch(preferencesActions.clearNotice())} aria-label="Dismiss notification"><X size={15}/></button></div>}
      <div className="workspace-summary"><span><strong>{loading ? '—' : totalElements}</strong> recipients with preferences</span><span><ShieldCheck size={14}/> Opt-outs always apply. Delivery windows apply to every priority.</span><button disabled={busy || loading} onClick={() => void dispatch(loadPreferences())} aria-label="Refresh preferences"><RefreshCw size={14}/> Refresh</button></div>
      {loading && !records.length ? <div className="empty panel" role="status"><RefreshCw className="spin" size={24}/><h2>Loading preferences</h2><p>Retrieving the current tenant’s recipients.</p></div>
      : !records.length && !query && !selected ? <div className="empty-workspace panel"><div className="empty-intro"><div className="icon-tile"><UserRound size={25}/></div><h2>{error ? 'Preferences are unavailable' : 'Every recipient follows your channel policy'}</h2><p>{error ? 'Refresh when the service is available.' : 'Add a recipient by the subject ID your application sends with its events to customize subject, event, and channel preferences.'}</p><button className="primary" onClick={() => setCreating(true)}><Plus size={16}/> Add recipient</button></div></div>
      : <div className="record-workspace">
        <aside className="record-list panel" aria-label="Recipients">
          <div className="list-tools"><label className="search-box"><Search size={15}/><input aria-label="Search recipients" placeholder="Find a subject ID…" value={search} onChange={e => setSearch(e.target.value)}/></label></div>
          {records.map(r => <button className={`record-row ${selected?.subjectId === r.subjectId ? 'selected' : ''}`} key={r.subjectId} disabled={busy} aria-pressed={selected?.subjectId === r.subjectId} onClick={() => dispatch(preferencesActions.select(r))}>
            <div className="icon-tile">{r.optedOut ? <BellOff size={19}/> : r.schedulePref ? <Moon size={19}/> : <UserRound size={19}/>}</div>
            <div><strong>{r.subjectId}</strong><span>{summary(r)}</span></div>
            <span className={`status-dot ${r.optedOut ? 'paused' : ''}`} title={r.optedOut ? 'Paused' : 'Receiving'}/></button>)}
          {!records.length && <div className="list-empty">{loading ? 'Searching…' : 'No recipients match your search.'}</div>}
          <div className="pager"><PaginationControls page={page} totalPages={totalPages} disabled={busy || loading} onChange={p => dispatch(preferencesActions.setPage(p))}/></div>
          <div className="list-footer"><ShieldCheck size={14}/> Scoped to your signed-in tenant</div>
        </aside>
        {selected && <section className="record-detail panel">
          <div className="detail-header"><div className="detail-title"><div className="icon-tile large"><UserRound size={24}/></div><div><h2>{selected.subjectId}</h2><div className="muted">Updated {date(selected.updatedAt)}</div></div></div><span className={`badge ${selected.optedOut ? '' : 'enabled'}`}><i className="status-dot"/>{selected.optedOut ? 'Paused' : 'Receiving'}</span></div>
          <div className="detail-body">
            <PreferenceForm key={`${selected.subjectId}-${selected.revision}-${revision}`} initial={selected} busy={busy}
              submit={body => void dispatch(mutatePreference({ kind: 'save', subjectId: selected.subjectId, body, created: false }))}
              footer={<button type="button" className="danger" disabled={busy} onClick={() => setRemoving(true)}><Trash2 size={14}/> Remove</button>}/>
          </div>
        </section>}
      </div>}
    </main>
    {creating && <Dialog title="Add a recipient" busy={busy} close={() => { setCreating(false); dispatch(preferencesActions.clearError()); }}>
      {error && <div role="alert" className="banner error">{error}</div>}
      <PreferenceForm initial={emptyPreference()} busy={busy} askSubject
        submit={(body, subjectId) => void dispatch(mutatePreference({ kind: 'save', subjectId: subjectId!, body, created: true })).then(ok => { if (ok) setCreating(false); })}/>
    </Dialog>}
    {removing && selected && <Dialog title="Remove these preferences?" busy={busy} close={() => { setRemoving(false); dispatch(preferencesActions.clearError()); }}>
      {error && <div role="alert" className="banner error">{error}</div>}
      <p className="dialog-copy">{selected.subjectId} will receive notifications according to your channel policy again, including any channels they opted out of.</p>
      <div className="button-row dialog-footer"><button className="secondary" disabled={busy} onClick={() => setRemoving(false)}>Keep preferences</button><button className="danger" disabled={busy} onClick={() => void dispatch(mutatePreference({ kind: 'delete', subjectId: selected.subjectId })).then(ok => { if (ok) setRemoving(false); })}>{busy ? 'Removing…' : 'Remove preferences'}</button></div>
    </Dialog>}
  </div>;
}

function Dialog({ title, busy, close, children }: { title: string; busy: boolean; close: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); return () => ref.current?.close(); }, []);
  return <dialog ref={ref} className="record-dialog" aria-label={title} onCancel={e => { e.preventDefault(); if (!busy) close(); }}><div className="dialog-heading"><h2>{title}</h2><button aria-label="Close dialog" disabled={busy} onClick={close}><X size={19}/></button></div>{children}</dialog>;
}
