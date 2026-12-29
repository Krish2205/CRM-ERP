import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, ClipboardList, FileSliders, History, Layers, LayoutDashboard, Settings, SlidersHorizontal } from 'lucide-react';
import { PageHeader } from '@/shared/ui/layout/PageShell.jsx';
import CharacteristicsManager from './CharacteristicsManagerPage.jsx';
import CharacteristicClassManager from './CharacteristicClassManagerPage.jsx';
import CompanyProfilesManagerPage from './CompanyProfilesManagerPage.jsx';
import WorkspaceSettingsPage from './WorkspaceSettingsPage.jsx';
import CustomFieldsManagerPage from './CustomFieldsManagerPage.jsx';
import CRMPicklistsManagerPage from './CRMPicklistsManagerPage.jsx';
import ConfigurationOverview from './ConfigurationOverview.jsx';
import ConfigurationPackages from './ConfigurationPackages.jsx';
import ConfigurationLists from './ConfigurationLists.jsx';
import ProcurementPreferences from './ProcurementPreferences.jsx';

const sections = [
  { id: 'overview', label: 'Overview', group: 'Center', icon: LayoutDashboard, component: ConfigurationOverview },
  { id: 'workspace', label: 'Workspace preferences', group: 'Workspace', icon: SlidersHorizontal, component: WorkspaceSettingsPage },
  { id: 'companies', label: 'Company profile', group: 'Workspace', icon: Building2, component: CompanyProfilesManagerPage },
  { id: 'crm', label: 'Lists & workflows', group: 'CRM', icon: ClipboardList, component: CRMPicklistsManagerPage },
  { id: 'procurement', label: 'Procurement', group: 'Procurement', icon: ClipboardList, component: ProcurementPreferences },
  { id: 'characteristics', label: 'Characteristics', group: 'Products', icon: Settings, component: CharacteristicsManager },
  { id: 'classes', label: 'Classes & rules', group: 'Products', icon: Layers, component: CharacteristicClassManager },
  { id: 'custom-fields', label: 'Custom fields', group: 'Tools', icon: FileSliders, component: CustomFieldsManagerPage },
  { id: 'lists', label: 'Choice lists', group: 'Tools', icon: ClipboardList, component: ConfigurationLists },
  { id: 'packages', label: 'Templates & history', group: 'Tools', icon: History, component: ConfigurationPackages },
];

export default function ConfigurationMaster() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const current = sections.find((s) => s.id === params.get('section')) || sections[0];
  const Content = current.component;
  const navigate = (id, entity) => {
    const next = new URLSearchParams(params);
    next.set('section', id);
    if (entity) next.set('entity', entity); else next.delete('entity');
    setParams(next);
  };
  return <div className="h-full flex flex-col min-h-0 bg-canvas overflow-hidden">
    <div className="bg-surface border-b border-line shrink-0">
      <div className="ui-page-width py-4">
        <PageHeader variant="plain" title="Dynamic Configuration Center" subtitle="Manage workspace preferences, forms, product rules and workflows." />
      </div>
    </div>
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <aside className="hidden lg:block w-56 shrink-0 overflow-y-auto border-r border-line bg-surface p-3">
        {['Center', 'Workspace', 'CRM', 'Procurement', 'Products', 'Tools'].map((group) => <div key={group} className="mb-4">
          <p className="px-3 py-1 text-micro font-semibold uppercase tracking-wide text-ink-muted">{group}</p>
          {sections.filter((s) => s.group === group).map((section) => {
            const { id, label } = section;
            const Icon = section.icon;
            return <button key={id} type="button"
            aria-current={current.id === id ? 'page' : undefined} onClick={() => navigate(id)}
            className={'flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-body font-medium ' +
              (current.id === id ? 'bg-accent-soft text-accent-strong' : 'text-ink-secondary hover:bg-sunken')}>
            <Icon size={17} /> {label}
          </button>;
          })}
        </div>)}
      </aside>
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="ui-page-width ui-page-spacing">
          <label className="block lg:hidden text-label text-ink-secondary">Configuration section
            <select className="ui-select mt-1 w-full" value={current.id} onChange={(e) => navigate(e.target.value)}>
              {sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <Content key={current.id + (params.get('entity') || '')} navigate={navigate} search={search} setSearch={setSearch} initialEntity={params.get('entity')} />
        </div>
      </div>
    </div>
  </div>;
}
