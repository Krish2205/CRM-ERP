import { useEffect, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import { Button, Input } from '@/shared/ui/primitives/Controls.jsx';

const areas = [
  ['workspace', 'Workspace preferences', 'Currency, locale and terminology'],
  ['companies', 'Company profile', 'Company details and branding'],
  ['crm', 'Lists & workflows', 'CRM choices, pipelines and follow-up rules'],
  ['procurement', 'Procurement', 'Purchasing terminology and workspace labels'],
  ['characteristics', 'Characteristics', 'Reusable product attributes and values'],
  ['classes', 'Classes & rules', 'Product groups and conditional rules'],
  ['custom-fields', 'Custom fields', 'Additional fields for record forms'],
  ['lists', 'Choice lists', 'Reusable dropdown options'],
  ['packages', 'Templates & history', 'Preview, export and restore workspace packages'],
];

export default function ConfigurationOverview({ navigate, search, setSearch }) {
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const load = () => {
    api.get('/configuration-packages/catalog').then(({ data }) => { setEntries(data); setError(false); })
      .catch(() => setError(true)).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);
  const query = search.trim().toLowerCase();
  const results = entries.filter((e) => [e.name, e.key, e.detail].some((v) => v?.toLowerCase().includes(query)));
  return <div className="space-y-5">
    <section className="ui-panel ui-panel-padding">
      <h2 className="text-section font-semibold text-ink">Find configuration</h2>
      <p className="mt-1 text-label text-ink-muted">Search fields, product characteristics, classes and pipelines.</p>
      <div className="relative mt-3">
        <Search size={17} className="absolute left-3 top-3 text-ink-muted" aria-hidden="true" />
        <Input aria-label="Search configurations" placeholder="Search by name, key or type" className="w-full pl-10"
          value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {error && <p role="alert" className="mt-3 text-danger">Configuration catalog could not be loaded. <Button variant="secondary" onClick={() => { setLoading(true); load(); }}>Retry</Button></p>}
      {query && !loading && !error && <div className="mt-3 divide-y divide-line">
        {!results.length && <p className="py-3 text-ink-muted">No matching configurations.</p>}
        {results.map((e, i) => <button type="button" key={e.section + e.key + i} onClick={() => navigate(e.section, e.entity_type)}
          className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left hover:bg-sunken">
          <span><span className="block font-medium text-ink">{e.name}</span><span className="text-label text-ink-muted">{e.key} · {e.detail}</span></span>
          <span className="text-label text-ink-muted">{e.usage} · {e.active ? 'Active' : 'Archived'}</span>
        </button>)}
      </div>}
    </section>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {areas.map(([id, title, description]) => <button key={id} type="button" onClick={() => navigate(id)}
        className="ui-panel ui-panel-padding text-left hover:border-accent-strong">
        <span className="flex items-center justify-between gap-2 font-semibold text-ink">{title}<ArrowRight size={16} className="text-ink-muted" /></span>
        <span className="mt-2 block text-label text-ink-muted">{description}</span>
        {['custom-fields', 'characteristics', 'classes', 'crm', 'lists'].includes(id) && !loading && !error &&
          <span className="mt-3 block text-label text-accent-strong">{entries.filter((e) => e.section === id).length} configured</span>}
      </button>)}
    </div>
  </div>;
}
