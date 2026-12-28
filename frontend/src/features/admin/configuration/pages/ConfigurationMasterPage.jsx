import React, { useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { spring } from '@/shared/motion/motion.js';
import CharacteristicsManager from '@/features/admin/configuration/pages/CharacteristicsManagerPage.jsx';
import CharacteristicClassManager from '@/features/admin/configuration/pages/CharacteristicClassManagerPage.jsx';
import CompanyProfilesManagerPage from '@/features/admin/configuration/pages/CompanyProfilesManagerPage.jsx';
import { Settings, Layers, Building2, SlidersHorizontal, ListFilter } from 'lucide-react';
import WorkspaceSettingsPage from '@/features/admin/configuration/pages/WorkspaceSettingsPage.jsx';
import CustomFieldsManagerPage from '@/features/admin/configuration/pages/CustomFieldsManagerPage.jsx';

const CONFIG_TABS = [
  { id: 'characteristics', label: 'Characteristics', icon: Settings },
  { id: 'classes', label: 'Classes', icon: Layers },
  { id: 'companies', label: 'Company Profile', icon: Building2 },
  { id: 'workspace', label: 'Workspace', icon: SlidersHorizontal },
  { id: 'custom-fields', label: 'Custom Fields', icon: ListFilter },
];

export default function ConfigurationMaster() {
  const [activeTab, setActiveTab] = useState('characteristics');

  const handleTabKeyDown = (e) => {
    const idx = CONFIG_TABS.findIndex((t) => t.id === activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveTab(CONFIG_TABS[(idx + 1) % CONFIG_TABS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(CONFIG_TABS[(idx - 1 + CONFIG_TABS.length) % CONFIG_TABS.length].id);
    }
  };

  return (
    <div className="h-full flex flex-col min-h-0 bg-canvas overflow-hidden">
      <div className="bg-surface border-b border-line sticky top-0 z-(--z-sticky) shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div>
            <h1 className="text-title font-semibold text-ink tracking-tight">
              Dynamic Configuration Center
            </h1>
            <p className="text-body text-ink-muted mt-0.5">
              Configure workspace defaults, custom fields, and product characteristics
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Configuration sections"
            onKeyDown={handleTabKeyDown}
            className="mt-4 flex gap-1 overflow-x-auto"
          >
            {CONFIG_TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex h-10 items-center gap-2 whitespace-nowrap px-3 text-body font-medium transition-colors cursor-pointer ${
                    selected ? 'text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon size={16} />
                  {tab.label}
                  {selected && (
                    <Motion.span
                      layoutId="config-tab-indicator"
                      transition={spring.snappy}
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-accent"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div
        role="tabpanel"
        aria-label={CONFIG_TABS.find((t) => t.id === activeTab)?.label}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        {activeTab === 'characteristics' ? (
          <div className="flex-1 min-h-0 flex flex-col">
            <CharacteristicsManager />
          </div>
        ) : activeTab === 'classes' ? (
          <div className="flex-1 min-h-0 flex flex-col">
            <CharacteristicClassManager />
          </div>
        ) : activeTab === 'companies' ? (
          <div
            className="flex-1 min-h-0 overflow-y-auto custom-scrollbar max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6"
            style={{ scrollbarWidth: 'thin', scrollbarColor: '#e2e2e0 transparent' }}
          >
            <CompanyProfilesManagerPage />
          </div>
        ) : activeTab === 'workspace' ? (
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
            <WorkspaceSettingsPage />
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
            <CustomFieldsManagerPage />
          </div>
        )}
      </div>
    </div>
  );
}
