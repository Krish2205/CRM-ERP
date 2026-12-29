import { useState } from 'react';
import { BookmarkPlus, Trash2 } from 'lucide-react';
import { useRef } from 'react';
import { showMessage } from '@/shared/lib/errors.js';

export default function SavedViewsControl(props) {
  return <SavedViewsForModule key={props.moduleKey} {...props} />;
}

function readViews(storageKey) {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function SavedViewsForModule({ moduleKey, currentView, onApply }) {
  const storageKey = `crm:saved-views:${moduleKey}`;
  const [views, setViews] = useState(() => readViews(storageKey));
  const [name, setName] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const savePanel = useRef(null);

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
    if (savePanel.current) savePanel.current.open = false;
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
      <details ref={savePanel} className="relative">
        <summary className="inline-flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-label font-semibold text-ink-secondary hover:bg-sunken">
          <BookmarkPlus size={14} /> Save view
        </summary>
        <div className="absolute right-0 top-full z-(--z-sticky) mt-1 flex min-w-56 flex-col gap-2 rounded-card border border-line bg-surface p-3 shadow-float">
          <label htmlFor={`saved-view-name-${moduleKey}`} className="text-label font-medium text-ink-secondary">View name</label>
          <input id={`saved-view-name-${moduleKey}`} value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') save(); }} placeholder="Name this view" className="h-9 rounded-control border border-control bg-surface px-3 text-label text-ink" />
          <button type="button" onClick={save} disabled={!name.trim()} className="h-9 rounded-control bg-ink px-3 text-label font-semibold text-surface disabled:opacity-50">Save</button>
        </div>
      </details>
    </div>
  );
}
