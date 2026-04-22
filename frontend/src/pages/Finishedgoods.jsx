import { useEffect, useState } from "react";
import axios from "axios";
import {
  Package, ChevronDown, ChevronRight, Plus, X, Save,
  Edit2, Trash2, Factory, Layers, DollarSign, TrendingUp,
  AlertCircle, Search, Filter, Download, Upload, Info,
} from "lucide-react";
import Modal from "../components/shared/Modal";

const API = "http://localhost:8000/api";

export default function FinishedGoods() {
  const [finishedGoods, setFinishedGoods] = useState([]);
  const [selectedFG, setSelectedFG] = useState(null);
  const [bomTree, setBomTree] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [uomConversions, setUomConversions] = useState([]);
  const [scrapConfigs, setScrapConfigs] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [showCreateMaterial, setShowCreateMaterial] = useState(false);
  const [showCreateBOM, setShowCreateBOM] = useState(false);
  const [editMode, setEditMode] = useState(false);

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    try {
      const [fg, mat, uom, scrap] = await Promise.all([
        axios.get(`${API}/materials?type=FG`),
        axios.get(`${API}/materials`),
        axios.get(`${API}/uom-conversions`),
        axios.get(`${API}/scrap-config`),
      ]);
      setFinishedGoods(fg.data);
      setMaterials(mat.data);
      setUomConversions(uom.data);
      setScrapConfigs(scrap.data);
      
      // Auto-select first FG if available
      if (fg.data.length > 0 && !selectedFG) {
        loadBOMTree(fg.data[0].id);
      }
    } catch (e) {
      console.error("Error fetching data:", e);
    } finally {
      setLoading(false);
    }
  };

  const loadBOMTree = async (materialId) => {
    try {
      const res = await axios.get(`${API}/bom/${materialId}`);
      setBomTree(res.data);
      setSelectedFG(materialId);
    } catch (e) {
      console.error("Error loading BOM:", e);
      // If no BOM exists, still select the FG
      const fg = finishedGoods.find(f => f.id === materialId);
      if (fg) {
        setBomTree({ ...fg, components: [], level: 0 });
        setSelectedFG(materialId);
      }
    }
  };

  const fmt = (n) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(n || 0);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 text-sm">Loading BOM structures…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg">
              <Package size={24} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900 tracking-tight">Bill of Materials</h1>
              <p className="text-slate-500 text-sm mt-0.5">ERP-Ready Multi-Level BOM Management</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowCreateMaterial(true)}
              className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-semibold transition-all flex items-center gap-2"
            >
              <Plus size={15} /> New Material
            </button>
            <button
              onClick={() => setShowCreateBOM(true)}
              className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl text-sm font-semibold shadow-lg shadow-indigo-200 hover:shadow-xl transition-all flex items-center gap-2"
            >
              <Plus size={15} /> Create BOM
            </button>
          </div>
        </div>

        {/* Product Selector + Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* FG Selector */}
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
              Select Finished Good
            </label>
            <select
              value={selectedFG || ""}
              onChange={(e) => loadBOMTree(Number(e.target.value))}
              className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-slate-50"
            >
              <option value="">-- Select Product --</option>
              {finishedGoods.map(fg => (
                <option key={fg.id} value={fg.id}>
                  {fg.code} - {fg.name} ({fg.hasBOM ? "BOM exists" : "No BOM"})
                </option>
              ))}
            </select>

            {bomTree && (
              <div className="mt-4 grid grid-cols-3 gap-3">
                <StatBox label="Base UOM" value={bomTree.baseUOM} icon={<Package size={14} />} />
                <StatBox label="BOM Levels" value={countLevels(bomTree)} icon={<Layers size={14} />} />
                <StatBox label="Total Cost" value={fmt(bomTree.totalCost || 0)} icon={<DollarSign size={14} />} color="emerald" />
              </div>
            )}
          </div>

          {/* Quick Stats */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Master Data</h3>
            <div className="space-y-3">
              <QuickStat label="Total Materials" value={materials.length} color="indigo" />
              <QuickStat label="Finished Goods" value={finishedGoods.length} color="blue" />
              <QuickStat label="Semi-Finished" value={materials.filter(m => m.materialType === "SF").length} color="violet" />
              <QuickStat label="Raw Materials" value={materials.filter(m => m.materialType === "RM").length} color="slate" />
            </div>
          </div>
        </div>

        {/* BOM Tree Display */}
        {bomTree ? (
          <BOMTreeView
            item={bomTree}
            depth={0}
            isRoot={true}
            onEdit={() => setEditMode(true)}
          />
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-16 text-center">
            <Package size={48} className="mx-auto text-slate-300 mb-4" />
            <p className="text-slate-500 text-sm">Select a finished good to view its BOM structure</p>
          </div>
        )}

        {/* Material Master View */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-200 px-6 py-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-6 bg-slate-500 rounded-full" />
              <h3 className="font-bold text-slate-900">Material Master</h3>
              <span className="ml-auto text-xs font-semibold text-slate-500">{materials.length} materials</span>
            </div>
            <p className="text-xs text-slate-600 mt-1 font-medium">All materials with their characteristic values</p>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600">Code</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600">Category</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600">Characteristic Values</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600">Cost</th>
                </tr>
              </thead>
              <tbody>
                {materials.map((material, idx) => (
                  <tr key={material.id} className={`border-b border-slate-200 hover:bg-indigo-50 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}`}>
                    <td className="px-6 py-4">
                      <span className="font-mono text-sm font-semibold text-indigo-600">{material.code}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-medium text-slate-900">{material.name}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                        material.material_type === 'FG' ? 'bg-blue-100 text-blue-700' :
                        material.material_type === 'SF' ? 'bg-violet-100 text-violet-700' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {material.material_type === 'FG' ? 'Finished Good' :
                         material.material_type === 'SF' ? 'Semi-Finished' :
                         'Raw Material'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-slate-600">{material.category || '–'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        {material.characteristic_values && material.characteristic_values.length > 0 ? (
                          material.characteristic_values.map(cv => (
                            <div key={cv.id} className="inline-flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 rounded-full px-3 py-1.5">
                              <span className="text-xs font-semibold text-indigo-700">{cv.characteristic.name}:</span>
                              <span className="text-xs font-bold text-indigo-900 bg-indigo-100 px-2 py-0.5 rounded-full">{cv.value.name}</span>
                            </div>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400 italic">No values</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-semibold text-emerald-600">{fmt(material.standard_cost || 0)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {materials.length === 0 && (
              <div className="p-8 text-center">
                <p className="text-sm text-slate-500">No materials configured yet</p>
              </div>
            )}
          </div>
        </div>

        {/* Configuration Tables */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* UOM Conversions */}
          <ConfigTable
            title="UOM Conversion Rules"
            subtitle="(MUST CONFIGURE)"
            color="blue"
            data={uomConversions}
            columns={[
              { key: "fromUOM", label: "From" },
              { key: "toUOM", label: "To" },
              { key: "formula", label: "Formula", render: (v) => (
                <code className="bg-slate-100 text-indigo-700 px-2 py-1 rounded text-xs font-mono">{v}</code>
              )},
            ]}
            emptyMessage="No conversion rules configured"
          />

          {/* Scrap Config */}
          <ConfigTable
            title="Scrap & By-Product Configuration"
            subtitle="(IMPORTANT)"
            color="amber"
            data={scrapConfigs}
            columns={[
              { key: "scrapType", label: "Scrap Type" },
              { key: "sourceProcess", label: "Source" },
              { key: "erpTreatment", label: "Treatment", render: (v, row) => (
                <span className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  row.isRecoverable ? "bg-emerald-100 text-emerald-700" :
                  row.isSaleable    ? "bg-blue-100 text-blue-700" :
                  "bg-slate-100 text-slate-700"
                }`}>
                  {v}
                </span>
              )},
            ]}
            emptyMessage="No scrap configurations"
            footer={
              <div className="mt-3 flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3">
                <Info size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-800">
                  <span className="font-bold">Scrap must be value-assigned</span> (negative cost) in ERP.
                </p>
              </div>
            }
          />

        </div>

      </div>

      {/* Modals */}
      {showCreateMaterial && (
        <CreateMaterialModal
          onClose={() => setShowCreateMaterial(false)}
          onSuccess={() => { fetchAll(); setShowCreateMaterial(false); }}
        />
      )}

      {showCreateBOM && (
        <CreateBOMModal
          materials={materials}
          finishedGoods={finishedGoods}
          onClose={() => setShowCreateBOM(false)}
          onSuccess={() => { fetchAll(); setShowCreateBOM(false); }}
        />
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   BOM TREE VIEWER (RECURSIVE)
═══════════════════════════════════════════════════════ */
function BOMTreeView({ item, depth, isRoot, onEdit }) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = item.components && item.components.length > 0;

  const levelColors = {
    0: { border: "border-slate-900", text: "text-slate-900", icon: "bg-slate-900 text-white", label: "ASSEMBLY" },
    1: { border: "border-indigo-600", text: "text-indigo-600", icon: "bg-indigo-600 text-white", label: "COMPONENT" },
    2: { border: "border-violet-600", text: "text-violet-600", icon: "bg-violet-600 text-white", label: "SUB-COMPONENT" },
    3: { border: "border-amber-600", text: "text-amber-600", icon: "bg-amber-600 text-white", label: "PART" },
  };

  const colors = levelColors[Math.min(depth, 3)] || levelColors[3];

  return (
    <div className={`${depth > 0 ? "ml-12 mt-6 relative pl-8 border-l-2 border-slate-100" : ""}`}>
      {depth > 0 && <div className="absolute top-8 left-0 w-8 h-0.5 bg-slate-100" />}
      
      {/* Premium Industrial Level Header */}
      <div className={`bg-white rounded-[2rem] p-6 flex items-center justify-between shadow-[0_4px_20px_rgba(0,0,0,0.03)] border-2 ${colors.border} transition-all hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)]`}>
        <div className="flex items-center gap-6">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg ${colors.icon}`}>
            {isRoot ? <Package size={20} strokeWidth={2.5} /> : <Layers size={20} strokeWidth={2.5} />}
          </div>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <span className={`text-[9px] font-black uppercase tracking-[0.2em] px-2 py-0.5 rounded-md ${colors.icon}`}>{colors.label} • LVL {depth}</span>
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">{item.materialType} • {item.code}</span>
            </div>
            <h3 className="text-lg font-black text-slate-900 tracking-tight">{item.name?.toUpperCase()}</h3>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right mr-4 border-r border-slate-100 pr-6 hidden md:block">
             <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Unit Valuation</p>
             <p className="text-sm font-black text-slate-900 tabular-nums">₹{(item.totalCost || 0).toLocaleString("en-IN")}</p>
          </div>
          {isRoot && onEdit && (
            <button
              onClick={onEdit}
              className="h-10 px-6 bg-slate-100 hover:bg-slate-900 hover:text-white rounded-xl transition-all text-[9px] font-black uppercase tracking-[0.2em] flex items-center gap-2"
            >
              <Edit2 size={13} strokeWidth={3} /> Re-Calculate
            </button>
          )}
          {hasChildren && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 hover:bg-slate-100 transition-all text-slate-600"
            >
              {expanded ? <ChevronDown size={20} strokeWidth={2.5} /> : <ChevronRight size={20} strokeWidth={2.5} />}
            </button>
          )}
        </div>
      </div>

      {/* Recursive Expansion */}
      {expanded && hasChildren && (
        <div className="mt-4 space-y-4">
          <div className="bg-white/50 backdrop-blur-sm rounded-[2rem] border border-slate-100 p-8">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-100">
                  <th className="pb-4">SKU Identity</th>
                  <th className="pb-4">Nomenclature</th>
                  <th className="pb-4 text-center">Config Qty</th>
                  <th className="pb-4">UOM</th>
                  <th className="pb-4 text-right">Ext. Valuation</th>
                  <th className="pb-4 text-center">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {item.components.map((comp) => (
                  <tr key={comp.id} className="group hover:bg-white transition-all">
                    <td className="py-4 font-mono text-[10px] font-bold text-indigo-600">{comp.code}</td>
                    <td className="py-4 font-black text-slate-900 text-xs uppercase">{comp.name}</td>
                    <td className="py-4 text-center">
                      <span className="px-2 py-1 bg-slate-900 text-white rounded-md text-[10px] font-black tabular-nums">{comp.quantity}</span>
                    </td>
                    <td className="py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">{comp.uom}</td>
                    <td className="py-4 text-right font-black text-slate-900 tabular-nums text-xs">
                      ₹{((comp.standardCost || 0) * comp.quantity).toLocaleString("en-IN")}
                    </td>
                    <td className="py-4 text-center">
                      <span className={`inline-flex px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border ${
                        comp.materialType === "RM" ? "bg-slate-50 text-slate-500 border-slate-200" :
                        comp.materialType === "SF" ? "bg-indigo-50 text-indigo-600 border-indigo-100" :
                        "bg-amber-50 text-amber-600 border-amber-100"
                      }`}>
                        {comp.materialType === "SF" ? "ASSEMBLY" : "COMPONENT"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {/* Recursively render children */}
          {item.components.map((child) =>
            child.components && child.components.length > 0 ? (
              <BOMTreeView key={child.id} item={child} depth={depth + 1} isRoot={false} />
            ) : null
          )}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   CREATE MATERIAL MODAL
═══════════════════════════════════════════════════════ */
function CreateMaterialModal({ onClose, onSuccess }) {
  const [form, setForm] = useState({
    code: "", name: "", materialType: "RM", category: "",
    baseUOM: "KG", standardCost: 0, scrapPercent: 0,
    lead_time_days: 0, imageUrl: "", notes: "", is_configurable: false,
    characteristic_class_id: null,
    characteristic: "",
    characteristic_value: "",
  });
  const [characteristicClasses, setCharacteristicClasses] = useState([]);
  const [allCharacteristics, setAllCharacteristics] = useState([]);
  const [characteristics, setCharacteristics] = useState([]);
  const [selectedCharacteristicValues, setSelectedCharacteristicValues] = useState({});
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [loadingCharacteristics, setLoadingCharacteristics] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Fetch characteristic classes and all characteristics
  useEffect(() => {
    const fetchConfigs = async () => {
      setLoadingClasses(true);
      try {
        const [clsRes, charRes] = await Promise.all([
          axios.get('http://localhost:8000/api/v1/config/characteristic-classes'),
          axios.get('http://localhost:8000/api/v1/config/characteristics')
        ]);
        setCharacteristicClasses(clsRes.data || []);
        setAllCharacteristics(charRes.data || []);
      } catch (err) {
        console.error('Failed to load characteristic configs:', err);
      } finally {
        setLoadingClasses(false);
      }
    };
    fetchConfigs();
  }, []);

  // Fetch characteristics when class is selected
  useEffect(() => {
    const fetchCharacteristics = async () => {
      if (form.materialType !== 'FG' || !form.characteristic_class_id) {
        setCharacteristics([]);
        setSelectedCharacteristicValues({});
        return;
      }

      setLoadingCharacteristics(true);
      try {
        const res = await axios.get(
          `http://localhost:8000/api/v1/config/characteristic-classes/${form.characteristic_class_id}/characteristics`
        );
        setCharacteristics(res.data || []);
        const initialValues = {};
        res.data?.forEach(char => {
          initialValues[char.id] = null;
        });
        setSelectedCharacteristicValues(initialValues);
      } catch (err) {
        console.error('Failed to load characteristics:', err);
        setCharacteristics([]);
      } finally {
        setLoadingCharacteristics(false);
      }
    };
    fetchCharacteristics();
  }, [form.characteristic_class_id, form.materialType]);

  const handleCharacteristicValueChange = (characteristicId, valueId) => {
    setSelectedCharacteristicValues({
      ...selectedCharacteristicValues,
      [characteristicId]: valueId ? Number(valueId) : null,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const apiData = {
        code: form.code,
        name: form.name,
        material_type: form.materialType,
        category: form.category,
        base_uom: form.baseUOM,
        standard_cost: form.standardCost,
        scrap_percent: form.scrapPercent,
        lead_time_days: form.lead_time_days,
        image_url: form.imageUrl,
        notes: form.notes,
        is_configurable: form.materialType === 'FG' ? form.is_configurable : false,
        characteristic_class_id: form.materialType === 'FG' ? form.characteristic_class_id : null,
        characteristic: form.materialType !== 'FG' ? form.characteristic : null,
        characteristic_value: form.materialType !== 'FG' ? form.characteristic_value : null,
      };
      
      const materialRes = await axios.post(`${API}/materials`, apiData);
      const materialId = materialRes.data.id;

      if (form.materialType === 'FG' && form.is_configurable && characteristics.length > 0) {
        for (const char of characteristics) {
          const valueId = selectedCharacteristicValues[char.id];
          if (valueId) {
            try {
              await axios.post(
                `${API}/materials/${materialId}/characteristics`,
                {
                  characteristic_id: char.id,
                  value_id: valueId,
                }
              );
            } catch (err) {
              console.warn(`Failed to set characteristic value for ${char.name}:`, err);
            }
          }
        }
      }

      onSuccess();
    } catch (err) {
      alert(err.response?.data?.detail || err.response?.data?.error || "Error creating material");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal 
      isOpen={true} 
      onClose={onClose} 
      title="Initialize Material SKU" 
      subtitle="Registry Creation for Master Data Management"
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-10">
        <div className="grid grid-cols-2 gap-8">
          <Field label="System Identity Code *" required>
            <input type="text" value={form.code}
              onChange={e => setForm({ ...form, code: e.target.value })}
              className="w-full h-12 border border-slate-200 rounded-xl px-4 bg-slate-50 focus:ring-4 focus:ring-indigo-50 outline-none text-xs font-black text-slate-900 transition-all shadow-inner"
              required 
              placeholder="e.g. FG-1002"
            />
          </Field>
          <Field label="Classification *">
            <select value={form.materialType}
              onChange={e => setForm({ ...form, materialType: e.target.value })}
              className="w-full h-12 border border-slate-200 rounded-xl px-4 bg-slate-50 focus:ring-4 focus:ring-indigo-50 outline-none text-xs font-black text-slate-900 transition-all shadow-inner cursor-pointer"
            >
              <option value="RM">RAW MATERIAL (RM)</option>
              <option value="SF">SEMI-FINISHED (SF)</option>
              <option value="FG">FINISHED GOOD (FG)</option>
            </select>
          </Field>
        </div>
        <Field label="Material Name *" required>
          <input type="text" value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            required />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Category">
            <input type="text" value={form.category}
              onChange={e => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          </Field>
          <Field label="Base UOM *">
            <select value={form.baseUOM}
              onChange={e => setForm({ ...form, baseUOM: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
              <option>KG</option><option>Meter</option><option>NOS</option>
              <option>Liter</option><option>MT</option>
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Standard Cost">
            <input type="number" step="0.01" value={form.standardCost}
              onChange={e => setForm({ ...form, standardCost: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          </Field>
          <Field label="Scrap %">
            <input type="number" step="0.1" value={form.scrapPercent}
              onChange={e => setForm({ ...form, scrapPercent: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          </Field>
          <Field label="Lead Time (days)">
            <input type="number" value={form.lead_time_days}
              onChange={e => setForm({ ...form, lead_time_days: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          </Field>
        </div>
        <Field label="Image URL">
          <input type="text" value={form.imageUrl}
            onChange={e => setForm({ ...form, imageUrl: e.target.value })}
            placeholder="https://..."
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </Field>
        
        {/* Characteristics Section */}
        <div className="border-t pt-4 mt-4">
          {form.materialType === 'FG' ? (
            <>
              <div className="flex items-center gap-3 mb-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_configurable}
                    onChange={e => setForm({ ...form, is_configurable: e.target.checked })}
                    className="w-4 h-4 rounded border-slate-300"
                  />
                  <span className="text-sm font-semibold text-slate-700">Configurable Product</span>
                </label>
              </div>
              
              {form.is_configurable && (
                <>
                  <Field label="Characteristic Class" required={form.is_configurable}>
                    <select 
                      value={form.characteristic_class_id || ""}
                      onChange={e => setForm({ ...form, characteristic_class_id: e.target.value ? Number(e.target.value) : null })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                      disabled={loadingClasses}
                    >
                      <option value="">Select a characteristic class...</option>
                      {characteristicClasses.map(klass => (
                        <option key={klass.id} value={klass.id}>
                          {klass.name} ({klass.code})
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-slate-500 mt-1">
                      {loadingClasses ? "Loading classes..." : "Select the class that defines characteristics for this product"}
                    </p>
                  </Field>

                  {form.characteristic_class_id && (
                    <div className="mt-4 p-3 bg-indigo-50 border border-indigo-200 rounded-lg">
                      <p className="text-xs font-semibold text-indigo-900 mb-3">Characteristic Values</p>
                      
                      {loadingCharacteristics ? (
                        <p className="text-xs text-indigo-700">Loading characteristics...</p>
                      ) : characteristics.length > 0 ? (
                        <div className="space-y-3">
                          {characteristics.map(char => (
                            <div key={char.id}>
                              <label className="text-xs font-medium text-slate-700 block mb-1">
                                {char.name}
                              </label>
                              <select
                                value={selectedCharacteristicValues[char.id] || ""}
                                onChange={e => handleCharacteristicValueChange(char.id, e.target.value)}
                                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                              >
                                <option value="">Select {char.name}...</option>
                                {char.values?.map(value => (
                                  <option key={value.id} value={value.id}>
                                    {value.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">No characteristics in this class</p>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <div className="mb-6 bg-slate-50 border border-slate-200 rounded-lg p-4">
              <p className="text-sm font-bold text-slate-700 mb-4">Ad-Hoc Characteristic (Optional)</p>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Characteristic">
                  <select
                    value={form.characteristic || ''}
                    onChange={e => setForm({ ...form, characteristic: e.target.value, characteristic_value: '' })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                  >
                    <option value="">Select Characteristic...</option>
                    {allCharacteristics.map(c => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Value">
                  {(() => {
                    const activeChar = allCharacteristics.find(c => c.name === form.characteristic);
                    if (!activeChar) {
                      return (
                        <input
                          type="text"
                          value={form.characteristic_value || ''}
                          onChange={e => setForm({ ...form, characteristic_value: e.target.value })}
                          placeholder="Select a characteristic first..."
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-100 cursor-not-allowed"
                          disabled
                        />
                      );
                    }
                    if (activeChar.data_type === 'ENUM' || activeChar.data_type === 'STRING') {
                      return (
                        <select
                          value={form.characteristic_value || ''}
                          onChange={e => setForm({ ...form, characteristic_value: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                        >
                          <option value="">Select Value...</option>
                          {activeChar.values?.map(val => (
                            <option key={val.id} value={val.value}>{val.value}</option>
                          ))}
                        </select>
                      );
                    }
                    if (activeChar.data_type === 'BOOLEAN') {
                      return (
                        <select
                          value={form.characteristic_value || ''}
                          onChange={e => setForm({ ...form, characteristic_value: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                        >
                          <option value="">Select...</option>
                          <option value="true">Yes</option>
                          <option value="false">No</option>
                        </select>
                      );
                    }
                    return (
                      <input
                        type="text"
                        value={form.characteristic_value || ''}
                        onChange={e => setForm({ ...form, characteristic_value: e.target.value })}
                        placeholder={`Enter ${activeChar.name}...`}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                      />
                    );
                  })()}
                </Field>
              </div>
            </div>
          )}
        </div>

        <Field label="Notes">
          <textarea rows={2} value={form.notes}
            onChange={e => setForm({ ...form, notes: e.target.value })}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </Field>
        <div className="flex gap-3 pt-4">
          <button type="button" onClick={onClose}
            className="flex-1 px-4 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors"
            disabled={submitting}
          >
            Cancel
          </button>
          <button type="submit"
            className="flex-1 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl text-sm font-semibold shadow-lg hover:shadow-xl transition-all disabled:opacity-50"
            disabled={submitting}
          >
            {submitting ? "Creating..." : "Create Material"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ═══════════════════════════════════════════════════════
   CREATE BOM MODAL
═══════════════════════════════════════════════════════ */
function CreateBOMModal({ materials, finishedGoods, onClose, onSuccess }) {
  const [materialId, setMaterialId] = useState("");
  const [outputQty, setOutputQty] = useState(1.0);
  const [outputUOM, setOutputUOM] = useState("");
  const [processScrapNotes, setProcessScrapNotes] = useState("");
  const [items, setItems] = useState([
    { componentId: "", quantity: 1, uom: "KG", scrapPercent: 0, notes: "", isOptional: false }
  ]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/bom`, {
        materialId: Number(materialId),
        outputQty, outputUOM, processScrapNotes, items
      });
      onSuccess();
    } catch (err) {
      alert(err.response?.data?.error || "Error creating BOM");
    }
  };

  const addItem = () => setItems([...items, { componentId: "", quantity: 1, uom: "KG", scrapPercent: 0, notes: "", isOptional: false }]);
  const removeItem = (idx) => setItems(items.filter((_, i) => i !== idx));
  const updateItem = (idx, field, value) => {
    const updated = [...items];
    updated[idx][field] = value;
    setItems(updated);
  };

  return (
    <Modal 
      isOpen={true} 
      onClose={onClose} 
      title="Define Assembly Structure" 
      subtitle="Multi-Level Bill of Materials Configuration"
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-10">
        <div className="grid grid-cols-3 gap-8">
          <Field label="Target Assembly SKU *" required>
            <select value={materialId} onChange={e => setMaterialId(e.target.value)}
              className="w-full h-12 border border-slate-200 rounded-xl px-4 bg-slate-50 focus:ring-4 focus:ring-indigo-50 outline-none text-xs font-black text-slate-900 transition-all shadow-inner cursor-pointer" 
              required
            >
              <option value="">SELECT MATERIAL...</option>
              {finishedGoods.filter(m => !m.hasBOM).map(m => (
                <option key={m.id} value={m.id}>{m.code} - {m.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Standard Yield Qty">
            <input type="number" step="0.01" value={outputQty}
              onChange={e => setOutputQty(Number(e.target.value))}
              className="w-full h-12 border border-slate-200 rounded-xl px-4 bg-slate-50 focus:ring-4 focus:ring-indigo-50 outline-none text-xs font-black text-slate-900 transition-all shadow-inner" 
            />
          </Field>
          <Field label="Yield Basis UOM">
            <input type="text" value={outputUOM}
              onChange={e => setOutputUOM(e.target.value)}
              placeholder="e.g. KG/NOS"
              className="w-full h-12 border border-slate-200 rounded-xl px-4 bg-slate-50 focus:ring-4 focus:ring-indigo-50 outline-none text-xs font-black text-slate-900 transition-all shadow-inner" 
            />
          </Field>
        </div>

        <Field label="Process Engineering Notes">
          <textarea rows={2} value={processScrapNotes}
            onChange={e => setProcessScrapNotes(e.target.value)}
            placeholder="Document startup loss, edge trim parameters, or specific environmental conditions..."
            className="w-full p-4 border border-slate-200 rounded-xl bg-slate-50 focus:ring-4 focus:ring-indigo-50 outline-none text-xs font-medium text-slate-600 transition-all shadow-inner" 
          />
        </Field>

        <div className="pt-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Component Resolution Matrix</h4>
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-1 italic">Define inputs for this assembly level</p>
            </div>
            <button type="button" onClick={addItem}
              className="h-10 px-6 bg-slate-900 text-white rounded-xl text-[9px] font-black uppercase tracking-[0.2em] hover:bg-black transition-all flex items-center gap-2 shadow-lg shadow-slate-200">
              <Plus size={14} strokeWidth={3} /> Integrate Component
            </button>
          </div>

          <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all group">
                <div className="col-span-5">
                  <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Component SKU</label>
                  <select value={item.componentId}
                    onChange={e => updateItem(idx, "componentId", e.target.value)}
                    className="w-full h-10 border border-slate-200 rounded-lg px-3 bg-slate-50 text-[11px] font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none">
                    <option value="">SELECT COMPONENT SKU...</option>
                    {materials.filter(m => m.materialType !== "FG").map(m => (
                      <option key={m.id} value={m.id}>{m.code} - {m.name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Qty</label>
                  <input type="number" step="0.001" placeholder="0.000" value={item.quantity}
                    onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
                    className="w-full h-10 border border-slate-200 rounded-lg px-3 bg-slate-50 text-[11px] font-black text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>
                <div className="col-span-2">
                  <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-2 block">UOM</label>
                  <select value={item.uom}
                    onChange={e => updateItem(idx, "uom", e.target.value)}
                    className="w-full h-10 border border-slate-200 rounded-lg px-3 bg-slate-50 text-[11px] font-bold text-slate-700 outline-none">
                    <option>KG</option><option>Meter</option><option>NOS</option>
                    <option>Liter</option><option>MT</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Scrap %</label>
                  <input type="number" step="0.1" placeholder="0.0" value={item.scrapPercent}
                    onChange={e => updateItem(idx, "scrapPercent", Number(e.target.value))}
                    className="w-full h-10 border border-slate-200 rounded-lg px-3 bg-slate-50 text-[11px] font-black text-amber-600 outline-none" />
                </div>
                <div className="col-span-1 flex items-end justify-end">
                  {items.length > 1 && (
                    <button type="button" onClick={() => removeItem(idx)}
                      className="w-10 h-10 flex items-center justify-center text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all">
                      <Trash2 size={16} strokeWidth={2.5} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-4 pt-8 border-t border-slate-100">
          <button type="button" onClick={onClose}
            className="flex-1 h-14 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-slate-900 hover:bg-slate-50 transition-all">
            Dismiss
          </button>
          <button type="submit"
            className="flex-[2] h-14 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-2xl shadow-slate-200 hover:bg-black active:scale-95 transition-all">
            Commit Assembly Structure
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ═══════════════════════════════════════════════════════
   SHARED UI COMPONENTS
═══════════════════════════════════════════════════════ */
function StatBox({ label, value, icon, color = "indigo" }) {
  return (
    <div className="text-center p-3 bg-slate-50 rounded-lg border border-slate-200">
      <div className={`inline-flex items-center justify-center w-8 h-8 rounded-lg bg-${color}-100 text-${color}-600 mb-2`}>
        {icon}
      </div>
      <p className="text-lg font-bold text-slate-900">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}

function QuickStat({ label, value, color }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-slate-600">{label}</span>
      <span className={`font-bold text-${color}-600`}>{value}</span>
    </div>
  );
}

function ConfigTable({ title, subtitle, color, data, columns, emptyMessage, footer }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className={`bg-gradient-to-r from-${color}-50 to-${color}-100 border-b border-${color}-200 px-6 py-4`}>
        <div className="flex items-center gap-2">
          <div className={`w-1 h-6 bg-${color}-500 rounded-full`} />
          <h3 className="font-bold text-slate-900">{title}</h3>
        </div>
        <p className={`text-xs text-${color}-700 mt-1 font-medium`}>{subtitle}</p>
      </div>
      <div className="p-6">
        {data.length === 0 ? (
          <p className="text-center text-slate-400 text-sm py-8">{emptyMessage}</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                {columns.map(col => <th key={col.key} className="pb-3">{col.label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((row, i) => (
                <tr key={i}>
                  {columns.map(col => (
                    <td key={col.key} className="py-3">
                      {col.render ? col.render(row[col.key], row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {footer}
      </div>
    </div>
  );
}

function Field({ label, required, children }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

/* MODAL CORE REPLACED WITH SHARED COMPONENT */

function countLevels(item, depth = 0) {
  if (!item.components || item.components.length === 0) return depth;
  return Math.max(...item.components.map(c => countLevels(c, depth + 1)));
}
