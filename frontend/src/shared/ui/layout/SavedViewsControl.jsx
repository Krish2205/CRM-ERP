import { useEffect, useState } from 'react';
import { BookmarkPlus, Trash2 } from 'lucide-react';
import { showMessage } from '@/shared/lib/errors.js';

export default function SavedViewsControl({ moduleKey, currentView, onApply }) {
  const storageKey = `crm:saved-views:${moduleKey}`;
  const [views, setViews] = useState([]);
  const [name, setName] = useState('');
  const [selectedId, setSelectedId] = useState('');

  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) || '[]');
      setViews(Array.isArray(parsed) ? parsed : []);
    } catch {
      setViews([]);
    }
  }, [storageKey]);

  const persist = (next) => {
    setViews(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
  };

  const save = () => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const saved = { id: `${Date.now()}`, name: cleanName, view: currentView };
    persist([...views, saved]);
    setSelectedId(saved.id);
    setName('');
    showMessage('View saved.');
  };

  const apply = (id) => {
    setSelectedId(id);
    const saved = views.find((view) => view.id === id);
    if (saved) onApply(saved.view);
  };

  const remove = () => {
    if (!selectedId) return;
    persist(views.filter((view) => view.id !== selectedId));
    setSelectedId('');
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`saved-view-${moduleKey}`}>Saved views</label>
      <select id={`saved-view-${moduleKey}`} value={selectedId} onChange={(event) => apply(event.target.value)} className="h-9 min-w-36 rounded-control border border-control bg-surface px-3 text-label text-ink-secondary">
        <option value="">Saved views</option>
        {views.map((view) => <option key={view.id} value={view.id}>{view.name}</option>)}
      </select>
      {selectedId && <button type="button" onClick={remove} title="Delete selected view" aria-label="Delete selected view" className="grid size-9 place-items-center rounded-control border border-line text-ink-muted hover:bg-sunken hover:text-danger"><Trash2 size={14} /></button>}
      <label className="sr-only" htmlFor={`saved-view-name-${moduleKey}`}>New saved view name</label>
      <input id={`saved-view-name-${moduleKey}`} value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') save(); }} placeholder="Name this view" className="h-9 w-32 rounded-control border border-control bg-surface px-3 text-label text-ink placeholder:text-ink-muted" />
      <button type="button" onClick={save} disabled={!name.trim()} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-label font-semibold text-ink-secondary hover:bg-sunken disabled:opacity-50"><BookmarkPlus size={14} /> Save view</button>
    </div>
  );
}
