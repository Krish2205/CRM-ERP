import { useEffect, useState } from 'react';
import api from '@/shared/api/httpClient.js';
import { showError, showMessage } from '@/shared/lib/errors.js';
import CustomFieldsEditor from './CustomFieldsEditor.jsx';

export default function CustomFieldsRecordPanel({ entityType, recordId }) {
  const [values, setValues] = useState({});
  const [savedValues, setSavedValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!recordId) return undefined;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    setEditing(false);
    api.get(`/api/v1/custom-fields/entities/${entityType}/${recordId}/values`, { signal: controller.signal })
      .then(({ data }) => {
        if (active) {
          const nextValues = data?.values || {};
          setValues(nextValues);
          setSavedValues(nextValues);
        }
      })
      .catch((error) => {
        if (active && error?.code !== 'ERR_CANCELED' && error?.name !== 'CanceledError') {
          setLoadFailed(true);
          showError(error, 'Unable to load additional fields');
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [entityType, recordId]);

  const save = async () => {
    setSaving(true);
    try {
      await api.put(`/api/v1/custom-fields/entities/${entityType}/${recordId}/values`, { values });
      setSavedValues(values);
      setEditing(false);
      setLoadFailed(false);
      showMessage('Additional fields saved.');
    } catch (error) {
      showError(error, 'Unable to save additional fields');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-section font-semibold text-ink">Additional fields</h3>
        {!loading && !loadFailed && (
          editing ? (
            <div className="flex gap-2">
              <button type="button" onClick={() => { setValues(savedValues); setEditing(false); }} className="rounded-control border border-line px-3 py-1.5 text-label text-ink-secondary">Cancel</button>
              <button type="button" onClick={save} disabled={saving} className="rounded-control bg-brand px-3 py-1.5 text-label font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-50">{saving ? 'Saving…' : 'Save fields'}</button>
            </div>
          ) : (
            <button type="button" onClick={() => setEditing(true)} className="rounded-control border border-line px-3 py-1.5 text-label font-semibold text-ink-secondary">Edit fields</button>
          )
        )}
      </div>
      {loading ? <p className="text-body text-ink-muted">Loading additional fields…</p> : loadFailed ? (
        <p className="text-body text-danger">Fields could not be loaded. Close and reopen this record to try again.</p>
      ) : (
        <CustomFieldsEditor entityType={entityType} values={values} onChange={setValues} readOnly={!editing} />
      )}
    </section>
  );
}
