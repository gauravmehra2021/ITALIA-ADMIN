import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icons';
import { Alert, Modal } from '../components/ui';
import { batchesApi, dailyClassesApi, type DailyClass, type WeekDay } from '../services/platformApi';
import type { Batch } from '../types';

const WEEK: { day: WeekDay; short: string }[] = [
  { day: 'Monday', short: 'Mon' },
  { day: 'Tuesday', short: 'Tue' },
  { day: 'Wednesday', short: 'Wed' },
  { day: 'Thursday', short: 'Thu' },
  { day: 'Friday', short: 'Fri' },
  { day: 'Saturday', short: 'Sat' },
  { day: 'Sunday', short: 'Sun' },
];
const ALL_BUT_SUNDAY: WeekDay[] = WEEK.slice(0, 6).map((w) => w.day);

function nextLabel(d: DailyClass) {
  if (!d.nextStartUtc) return '';
  const start = new Date(d.nextStartUtc);
  const today = new Date().toDateString();
  const tomorrow = new Date(Date.now() + 86400000).toDateString();
  const day = start.toDateString() === today ? 'Today' : start.toDateString() === tomorrow ? 'Tomorrow'
    : start.toLocaleDateString(undefined, { weekday: 'long' });
  return `Next: ${day} ${start.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} (your time)`;
}

/**
 * Live classes. Batch, link and class are separate: each class has a name, a batch, week days, a time (Italy time)
 * and its own link; a batch can have several classes. The batch's students get a notification 5 minutes before,
 * and their Join button works from then until the class ends.
 */
export function DailyClassesCard({ canEdit }: { canEdit: boolean }) {
  const [items, setItems] = useState<DailyClass[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Form: editingId null = adding a new class.
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [batchId, setBatchId] = useState('');
  const [days, setDays] = useState<WeekDay[]>(ALL_BUT_SUNDAY);
  const [start, setStart] = useState('11:00');
  const [end, setEnd] = useState('12:00');
  const [link, setLink] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DailyClass | null>(null);

  async function load() {
    try {
      setItems(await dailyClassesApi.list());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load live classes.');
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => {
    void load();
    if (canEdit) batchesApi.list().then(setBatches).catch(() => setBatches([]));
    // Keep "Live now" / "Next" up to date.
    const timer = window.setInterval(() => void load(), 60000);
    return () => window.clearInterval(timer);
  }, [canEdit]);

  function openAdd() {
    setFormError(null);
    setEditingId(null);
    setTitle('');
    setBatchId(batches[0]?.id ?? '');
    setDays(ALL_BUT_SUNDAY);
    setStart('11:00');
    setEnd('12:00');
    setLink('');
    setFormOpen(true);
  }

  function openEdit(d: DailyClass) {
    setFormError(null);
    setEditingId(d.id);
    setTitle(d.title);
    setBatchId(d.batchId);
    setDays(d.days);
    setStart(d.startTime);
    setEnd(d.endTime);
    setLink(d.meetingUrl ?? '');
    setFormOpen(true);
  }

  const toggleDay = (day: WeekDay) =>
    setDays((cur) => (cur.includes(day) ? cur.filter((x) => x !== day) : [...cur, day]));

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!batchId) return setFormError('Choose the batch this class is for.');
    if (days.length === 0) return setFormError('Choose at least one day.');
    setSaving(true);
    setFormError(null);
    try {
      const body = { title: title.trim(), batchId, days, startTime: start, endTime: end, meetingUrl: link.trim() };
      const saved = editingId ? await dailyClassesApi.update(editingId, body) : await dailyClassesApi.create(body);
      setToast(editingId ? `“${saved.title}” saved.` : `“${saved.title}” added.`);
      setFormOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!confirmDelete) return;
    const d = confirmDelete;
    setConfirmDelete(null);
    try {
      await dailyClassesApi.remove(d.id);
      setToast(`“${d.title}” removed.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove.');
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setToast('Meeting link copied.');
    } catch {
      window.prompt('Copy the meeting link:', url);
    }
  }

  if (!loaded) return null;
  const noBatches = canEdit && batches.length === 0;
  // When editing a class whose batch the list doesn't show (e.g. no Batches access), keep it selectable.
  const editingItem = items.find((d) => d.id === editingId);
  const batchOptions = editingItem && !batches.some((b) => b.id === editingItem.batchId)
    ? [{ id: editingItem.batchId, name: editingItem.batchName }, ...batches]
    : batches;

  return (
    <section className="card daily-card">
      <div className="card-head">
        <div>
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Icon.Calendar size={18} /> Live classes</h2>
          <p>
            Each class has its own name, batch, days, time (Italy time) and link. No dates needed. The batch's students
            get a notification 5 minutes before, and their Join button works from then until the class ends.
          </p>
        </div>
        {canEdit && (
          <button type="button" className="btn btn-primary" onClick={openAdd} disabled={noBatches} title={noBatches ? 'Create a batch first' : undefined}>
            <Icon.Plus size={18} /> Add live class
          </button>
        )}
      </div>

      {toast && <div className="daily-msg"><Alert tone="success" onClose={() => setToast(null)}>{toast}</Alert></div>}
      {error && <div className="daily-msg"><Alert tone="error" onClose={() => setError(null)}>{error}</Alert></div>}
      {noBatches && (
        <div className="daily-msg"><Alert tone="info">A class is for one batch. <Link to="/app/batches">Create a batch</Link> first.</Alert></div>
      )}

      <div className="daily-list">
        {items.length === 0 && (
          <p className="muted small" style={{ margin: '4px 0 8px' }}>No live class yet.{canEdit && !noBatches ? ' Click “Add live class” to add one.' : ''}</p>
        )}
        {items.map((d) => (
          <article key={d.id} className={`daily-row ${d.isOpen ? 'is-live' : ''}`}>
            <div className="daily-time">
              <strong>{d.startTime}–{d.endTime}</strong>
              <span>Italy time</span>
            </div>
            <div className="daily-main">
              <div className="class-title">
                <strong>{d.title}</strong>
                {d.isOpen && <span className="badge badge-dot badge-red">Live now</span>}
              </div>
              <div className="daily-days" aria-label="Class days">
                {WEEK.map((w) => (
                  <span key={w.day} className={`day-pill ${d.days.includes(w.day) ? 'on' : ''}`}>{w.short}</span>
                ))}
              </div>
              <div className="class-meta">
                <span className="class-batch"><Icon.Layers size={14} /> {d.batchName} · {d.studentCount} student{d.studentCount === 1 ? '' : 's'}</span>
                {d.mentorName && <span><Icon.Cap size={14} /> {d.mentorName}</span>}
                {!d.isOpen && nextLabel(d) && <span><Icon.Clock size={14} /> {nextLabel(d)}</span>}
              </div>
            </div>
            <div className="class-actions">
              {d.meetingUrl && (
                <button type="button" className="icon-btn sm" onClick={() => void copy(d.meetingUrl!)} title="Copy meeting link" aria-label={`Copy ${d.title} link`}>
                  <Icon.Copy size={15} />
                </button>
              )}
              {canEdit && (
                <button type="button" className="icon-btn sm" onClick={() => openEdit(d)} title="Change name, batch, days, time or link" aria-label={`Edit ${d.title}`}>
                  <Icon.Edit size={15} />
                </button>
              )}
              {canEdit && (
                <button type="button" className="icon-btn sm danger" onClick={() => setConfirmDelete(d)} title="Remove this class" aria-label={`Delete ${d.title}`}>
                  <Icon.Trash size={15} />
                </button>
              )}
              {d.meetingUrl && (
                <a className={`btn btn-sm ${d.isOpen ? 'btn-danger' : 'btn-primary'}`} href={d.meetingUrl} target="_blank" rel="noopener noreferrer">
                  <Icon.Video size={15} /> Join
                </a>
              )}
            </div>
          </article>
        ))}
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit live class' : 'Add live class'}
        subtitle="Only the chosen batch's students see it, get the notification and can join."
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</button>
            <button type="submit" form="daily-form" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save' : 'Add class'}</button>
          </>
        }
      >
        <form id="daily-form" onSubmit={save}>
          {formError && <div style={{ marginBottom: 14 }}><Alert tone="error">{formError}</Alert></div>}
          <div className="field">
            <label htmlFor="daily-title">Class name <span className="muted">(optional)</span></label>
            <input id="daily-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="e.g. Speaking practice (empty = batch name)" />
          </div>
          <div className="field">
            <label htmlFor="daily-batch">Batch</label>
            <select id="daily-batch" value={batchId} onChange={(e) => setBatchId(e.target.value)} required>
              {batchOptions.length === 0 && <option value="">No batches yet</option>}
              {batchOptions.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Days</label>
            <div className="day-picker" role="group" aria-label="Class days">
              {WEEK.map((w) => (
                <button key={w.day} type="button" className={`day-pill pick ${days.includes(w.day) ? 'on' : ''}`} aria-pressed={days.includes(w.day)} onClick={() => toggleDay(w.day)}>
                  {w.short}
                </button>
              ))}
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="daily-start">From (Italy time)</label>
              <input id="daily-start" type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="daily-end">To (Italy time)</label>
              <input id="daily-end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="daily-link">Meeting link</label>
            <input id="daily-link" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.google.com/abc-defg-hij" required />
          </div>
        </form>
      </Modal>

      <Modal
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title={`Remove “${confirmDelete?.title ?? ''}”?`}
        subtitle="Its students will no longer see this class or get its notification. The batch and its students stay."
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>Keep</button>
            <button type="button" className="btn btn-danger" onClick={() => void remove()}><Icon.Trash size={16} /> Remove</button>
          </>
        }
      >
        {confirmDelete && <p className="muted">{confirmDelete.batchName} · {confirmDelete.startTime}–{confirmDelete.endTime} (Italy time)</p>}
      </Modal>
    </section>
  );
}
