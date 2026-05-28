import React, { useState } from 'react';
import CharacteristicsManager from '@/features/admin/configuration/pages/CharacteristicsManagerPage.jsx';
import CharacteristicClassManager from '@/features/admin/configuration/pages/CharacteristicClassManagerPage.jsx';
import CompanyProfilesManagerPage from '@/features/admin/configuration/pages/CompanyProfilesManagerPage.jsx';
import { Settings, Layers, Building2 } from 'lucide-react';

export default function ConfigurationMaster() {
  const [activeTab, setActiveTab] = useState('characteristics');

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dynamic Configuration Center</h1>
              <p className="text-sm text-slate-500 mt-1">Manage global characteristics and characteristic classes</p>
            </div>
            
            <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                onClick={() => setActiveTab('characteristics')}
                className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                  activeTab === 'characteristics'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                }`}
              >
                <Settings size={18} />
                Characteristics
              </button>
              <button
                onClick={() => setActiveTab('classes')}
                className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                  activeTab === 'classes'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                }`}
              >
                <Layers size={18} />
                Classes
              </button>
              <button
                onClick={() => setActiveTab('companies')}
                className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                  activeTab === 'companies'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                }`}
              >
                <Building2 size={18} />
                Company Profile
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'characteristics' ? (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <CharacteristicsManager />
          </div>
        ) : activeTab === 'classes' ? (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <CharacteristicClassManager />
          </div>
        ) : (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <CompanyProfilesManagerPage />
          </div>
        )}
      </div>
    </div>
  );
}
