import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Check, Circle, Trash2 } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import { confirmAction, showError, showMessage } from '@/shared/lib/errors.js';

export default function RecordActivityTimeline({ entityType, recordId, title = 'Activity timeline' }) {
  const [activities, setActivities] = useState([]);
  const [types, setTypes] = useState([]);
  const [activityType, setActivityType] = useState('');
  const [notes, setNotes] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadActivities = useCallback(async (signal) => {
    const response = await api.get('/api/v1/activities', {
      params: { entity_type: entityType, record_id: recordId },
      signal,
    });
    setActivities(response.data || []);
  }, [entityType, recordId]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    Promise.all([
      loadActivities(controller.signal),
      api.get('/config/crm-picklists', { signal: controller.signal }),
    ])
      .then(([, picklists]) => {
        if (!active) return;
        const activeTypes = (picklists.data?.activityTypes || []).filter((item) => item.is_active !== false).map((item) => item.value);
        setTypes(activeTypes);
        setActivityType((current) => activeTypes.includes(current) ? current : activeTypes[0] || '');
      })
      .catch((error) => {
        if (active && error?.code !== 'ERR_CANCELED' && error?.name !== 'CanceledError') showError(error, 'Unable to load activities');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [loadActivities]);

  const createActivity = async (event) => {
    event.preventDefault();
    if (!activityType) {
      showMessage('Add an active activity type in CRM Fields before logging an activity.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/api/v1/activities', {
        entityType,
        recordId: String(recordId),
        activityType,
        notes,
        assignedTo,
        dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      });
      setNotes('');
      setAssignedTo('');
      setDueAt('');
      await loadActivities();
    } catch (error) {
      showError(error, 'Unable to save activity');
    } finally {
      setSaving(false);
    }
  };

  const toggleCompleted = async (activity) => {
    try {
      await api.patch(`/api/v1/activities/${activity.id}`, { isCompleted: !activity.isCompleted });
      await loadActivities();
    } catch (error) {
      showError(error, 'Unable to update activity');
    }
  };

  const removeActivity = async (activity) => {
    if (!(await confirmAction('Delete this activity?', { confirmLabel: 'Delete' }))) return;
    try {
      await api.delete(`/api/v1/activities/${activity.id}`);
      await loadActivities();
      showMessage('Activity deleted.');
    } catch (error) {
      showError(error, 'Unable to delete activity');
    }
  };

  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <div className="mb-4 flex items-center gap-2">
        <CalendarClock size={16} className="text-accent-strong" />
        <h3 className="text-section font-semibold text-ink">{title}</h3>
      </div>
      <form onSubmit={createActivity} className="mb-5 grid gap-3 rounded-control border border-line bg-sunken p-3 md:grid-cols-2">
        <label className="text-label text-ink-secondary">
          Activity type
          <select required value={activityType} onChange={(event) => setActivityType(event.target.value)} className="mt-1 block h-10 w-full rounded-control border border-control bg-surface px-3 text-body text-ink">
            <option value="">Choose type…</option>
            {types.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label className="text-label text-ink-secondary">
          Assigned to
          <input value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} className="mt-1 block h-10 w-full rounded-control border border-control bg-surface px-3 text-body text-ink" placeholder="Name or team" />
        </label>
        <label className="text-label text-ink-secondary md:col-span-2">
          Notes
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} className="mt-1 block w-full rounded-control border border-control bg-surface px-3 py-2 text-body text-ink" />
        </label>
        <label className="text-label text-ink-secondary">
          Reminder due
          <input type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} className="mt-1 block h-10 w-full rounded-control border border-control bg-surface px-3 text-body text-ink" />
        </label>
        <div className="flex items-end justify-end">
          <button type="submit" disabled={saving || loading || !types.length} className="h-10 rounded-control bg-brand px-4 text-label font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-50">{saving ? 'Saving…' : 'Log activity'}</button>
        </div>
      </form>

      {loading ? <p className="py-3 text-body text-ink-muted">Loading timeline…</p> : activities.length === 0 ? (
        <p className="rounded-control border border-dashed border-line px-4 py-5 text-center text-body text-ink-muted">No activity recorded yet.</p>
      ) : (
        <ul className="space-y-2">
          {activities.map((activity) => (
            <li key={activity.id} className="flex items-start gap-3 rounded-control border border-line px-3 py-3">
              <button type="button" onClick={() => toggleCompleted(activity)} title={activity.isCompleted ? 'Mark open' : 'Mark complete'} className="mt-0.5 text-accent-strong">
                {activity.isCompleted ? <Check size={16} /> : <Circle size={16} />}
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className={`text-label font-semibold ${activity.isCompleted ? 'text-ink-muted line-through' : 'text-ink'}`}>{activity.activityType}</span>
                  {activity.assignedTo && <span className="text-label text-ink-muted">· {activity.assignedTo}</span>}
                  {activity.dueAt && <span className="text-label text-ink-muted">· Due {new Date(activity.dueAt).toLocaleString()}</span>}
                </div>
                {activity.notes && <p className="mt-1 whitespace-pre-wrap text-body text-ink-secondary">{activity.notes}</p>}
                <p className="mt-1 text-label text-ink-muted">{activity.createdAt ? new Date(activity.createdAt).toLocaleString() : '—'}</p>
              </div>
              <button type="button" onClick={() => removeActivity(activity)} title="Delete activity" className="rounded p-1 text-ink-muted hover:text-danger"><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
