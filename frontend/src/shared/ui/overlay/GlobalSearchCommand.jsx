import { useEffect, useRef, useState } from 'react';
import { Search, Command, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '@/shared/api/httpClient.js';
import Modal from '@/shared/ui/overlay/Modal.jsx';
import { showError } from '@/shared/lib/errors.js';

export default function GlobalSearchCommand() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await api.get('/api/v1/search', { params: { q: query.trim() }, signal: controller.signal });
        setResults(response.data || []);
      } catch (error) {
        if (error?.code !== 'ERR_CANCELED' && error?.name !== 'CanceledError') {
          setResults([]);
          showError(error, 'Workspace search is unavailable');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const choose = (result) => {
    setOpen(false);
    setQuery('');
    navigate(`${result.route}?search=${encodeURIComponent(result.label)}`);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-2 rounded-control border border-line bg-canvas px-3 text-label font-medium text-ink-secondary transition hover:bg-sunken focus-visible:outline-2 focus-visible:outline-highlight md:w-64"
        aria-label="Search workspace"
        title="Search workspace (Ctrl or Command + K)"
      >
        <Search size={15} />
        <span className="hidden flex-1 text-left sm:inline">Search workspace</span>
        <kbd className="hidden rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] text-ink-muted md:inline-flex"><Command size={10} className="mr-1" />K</kbd>
      </button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Search workspace" subtitle="Find CRM and manufacturing records" size="lg">
        <div className="space-y-4">
          <label className="flex h-12 items-center gap-3 rounded-control border border-control bg-surface px-4 focus-within:border-accent-strong">
            <Search size={17} className="text-ink-muted" />
            <input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search names, companies, IDs, materials…" className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-muted" />
            <kbd className="rounded border border-line px-1.5 py-0.5 text-[10px] text-ink-muted">ESC</kbd>
          </label>
          <div className="max-h-[55vh] overflow-y-auto">
            {loading ? <p className="px-3 py-5 text-center text-body text-ink-muted">Searching…</p> : query.trim().length < 2 ? (
              <p className="px-3 py-5 text-center text-body text-ink-muted">Type at least two characters to search.</p>
            ) : results.length === 0 ? (
              <p className="px-3 py-5 text-center text-body text-ink-muted">No matching records found.</p>
            ) : (
              <ul className="space-y-1">
                {results.map((result) => (
                  <li key={`${result.type}-${result.recordId}`}>
                    <button type="button" onClick={() => choose(result)} className="flex w-full items-center gap-3 rounded-control px-3 py-3 text-left hover:bg-sunken focus-visible:outline-2 focus-visible:outline-accent">
                      <span className="min-w-20 rounded-full bg-sunken px-2 py-1 text-center text-label font-semibold text-ink-muted">{result.type}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body font-semibold text-ink">{result.label}</span>
                        <span className="block truncate text-label text-ink-muted">{result.detail}</span>
                      </span>
                      <ArrowRight size={15} className="text-ink-muted" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
