import { useEffect, useState } from "react";
import axios from "axios";
import {
  Package, ChevronDown, ChevronRight, Plus, X, Save,
  Edit2, Trash2, Factory, Layers, DollarSign, TrendingUp,
  AlertCircle, Search, Filter, Download, Upload, Info,
} from "lucide-react";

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
                              {cv.value ? (
                                <span className="text-xs font-bold text-indigo-900 bg-indigo-100 px-2 py-0.5 rounded-full">{cv.value.value}</span>
                              ) : (
                                <span className="text-xs font-bold text-indigo-900 bg-indigo-100 px-2 py-0.5 rounded-full">{cv.custom_value}</span>
                              )}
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
    0: { bg: "from-slate-800 to-slate-700", text: "text-white", icon: "text-slate-300", badge: "bg-slate-600" },
    1: { bg: "from-indigo-600 to-blue-600", text: "text-white", icon: "text-indigo-200", badge: "bg-indigo-500" },
    2: { bg: "from-violet-600 to-purple-600", text: "text-white", icon: "text-violet-200", badge: "bg-violet-500" },
    3: { bg: "from-amber-600 to-orange-600", text: "text-white", icon: "text-amber-200", badge: "bg-amber-500" },
  };

  const colors = levelColors[Math.min(depth, 3)] || levelColors[3];

  return (
    <div className={`${depth > 0 ? "ml-8 mt-4" : ""}`}>
      
      {/* Level Header */}
      <div className={`bg-gradient-to-r ${colors.bg} rounded-t-2xl px-6 py-4 flex items-center justify-between shadow-lg ${!hasChildren || !expanded ? "rounded-b-2xl" : ""}`}>
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center ${colors.icon}`}>
            {isRoot ? <Package size={18} /> : <Factory size={18} />}
          </div>
          <div className="flex items-center gap-3">
            <div>
              <h3 className={`text-lg font-bold ${colors.text}`}>
                LEVEL {depth} — {item.name?.toUpperCase()}
              </h3>
              <p className={`text-sm ${colors.icon} mt-0.5`}>
                {item.materialType}: {item.code}
                {item.bomNumber && ` • BOM: ${item.bomNumber}`}
              </p>
            </div>
            <span className={`${colors.badge} ${colors.text} px-3 py-1 rounded-full text-xs font-bold`}>
              {item.materialType}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isRoot && onEdit && (
            <button
              onClick={onEdit}
              className={`px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors ${colors.text} text-sm font-semibold flex items-center gap-2`}
            >
              <Edit2 size={14} /> Edit BOM
            </button>
          )}
          {hasChildren && (
            <button
              onClick={() => setExpanded(!expanded)}
              className={`p-2 rounded-lg hover:bg-white/10 transition-colors ${colors.text}`}
            >
              {expanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
            </button>
          )}
        </div>
      </div>

      {/* Level Content */}
      {expanded && (
        <div className="bg-white rounded-b-2xl shadow-sm border-x border-b border-slate-200 overflow-hidden">

          {/* Product Image */}
          {item.imageUrl && (
            <div className="p-6 border-b border-slate-100">
              <img src={item.imageUrl} alt={item.name} className="w-full max-w-md h-48 object-cover rounded-xl border border-slate-200" />
            </div>
          )}

          {/* Components Table */}
          {hasChildren && (
            <div className="p-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider border-b-2 border-slate-200">
                    <th className="pb-3">Material Code</th>
                    <th className="pb-3">Component Name</th>
                    <th className="pb-3">Qty</th>
                    <th className="pb-3">UOM</th>
                    <th className="pb-3">Scrap %</th>
                    <th className="pb-3">Std Cost</th>
                    <th className="pb-3">Ext Cost</th>
                    <th className="pb-3">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {item.components.map((comp) => {
                    const extCost = (comp.standardCost || 0) * comp.quantity;
                    return (
                      <tr key={comp.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3.5 font-mono text-xs text-slate-600">{comp.code}</td>
                        <td className="py-3.5 font-semibold text-slate-900">{comp.name}</td>
                        <td className="py-3.5 font-mono font-bold text-indigo-600">{comp.quantity}</td>
                        <td className="py-3.5 text-slate-600">{comp.uom}</td>
                        <td className="py-3.5">
                          {comp.scrapPercent > 0
                            ? <span className="font-semibold text-amber-600">{comp.scrapPercent}%</span>
                            : <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-3.5 text-slate-700 font-mono text-xs">
                          ₹{(comp.standardCost || 0).toFixed(2)}
                        </td>
                        <td className="py-3.5 text-emerald-700 font-semibold font-mono text-xs">
                          ₹{extCost.toFixed(2)}
                        </td>
                        <td className="py-3.5">
                          <span className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-semibold ${
                            comp.materialType === "RM" ? "bg-slate-100 text-slate-700" :
                            comp.materialType === "SF" ? "bg-blue-100 text-blue-700" :
                            "bg-indigo-100 text-indigo-700"
                          }`}>
                            {comp.materialType}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Output metrics */}
              <div className="mt-4 flex items-center gap-6 text-sm">
                {item.outputUOM && (
                  <div className="flex items-center gap-2">
                    <div className="w-1 h-5 bg-gradient-to-b from-pink-500 to-rose-500 rounded-full" />
                    <span className="text-slate-600">Output UOM:</span>
                    <span className="font-bold text-pink-600">{item.outputUOM}</span>
                  </div>
                )}
                {item.outputQty && (
                  <div className="flex items-center gap-2">
                    <div className="w-1 h-5 bg-gradient-to-b from-blue-500 to-indigo-500 rounded-full" />
                    <span className="text-slate-600">Output Qty:</span>
                    <span className="font-bold text-blue-600">{item.outputQty}</span>
                  </div>
                )}
              </div>

              {/* Process Scrap Notes */}
              {item.processScrapNotes && (
                <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertCircle size={14} className="text-amber-600" />
                    <span className="font-bold text-amber-900">Process Scrap:</span>
                  </div>
                  <p className="text-amber-800 ml-5">{item.processScrapNotes}</p>
                </div>
              )}
            </div>
          )}

          {/* Recursively render children */}
          {hasChildren && item.components.map((child) =>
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
    leadTimeDays: 0, imageUrl: "", notes: "", is_configurable: false,
    characteristic_class_id: null,
  });
  const [characteristicClasses, setCharacteristicClasses] = useState([]);
  const [allCharacteristics, setAllCharacteristics] = useState([]);
  const [characteristics, setCharacteristics] = useState([]); // Selected class characteristics OR manually added characteristics
  const [selectedCharacteristicValues, setSelectedCharacteristicValues] = useState({});
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [loadingCharacteristics, setLoadingCharacteristics] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Fetch characteristic classes
  useEffect(() => {
    const fetchClasses = async () => {
      setLoadingClasses(true);
      try {
        const res = await axios.get('http://localhost:8000/api/v1/config/characteristic-classes');
        setCharacteristicClasses(res.data);
      } catch (err) {
        console.error('Failed to load characteristic classes:', err);
      } finally {
        setLoadingClasses(false);
      }
    };
    fetchClasses();
  }, []);

  // Fetch characteristics when class is selected
  useEffect(() => {
    const fetchCharacteristics = async () => {
      if (form.materialType !== 'FG') {
        setCharacteristics([]);
        setSelectedCharacteristicValues({});
        return;
      }
      if (!form.characteristic_class_id) {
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
        console.error('Failed to load class characteristics:', err);
        setCharacteristics([]);
      } finally {
        setLoadingCharacteristics(false);
      }
    };
    fetchCharacteristics();
  }, [form.characteristic_class_id, form.materialType]);

  // Fetch all characteristics for RM/SF ad-hoc selection
  useEffect(() => {
    const fetchAllChars = async () => {
      try {
        const res = await axios.get('http://localhost:8000/api/v1/config/characteristics');
        setAllCharacteristics(res.data || []);
      } catch (e) {
        console.error('Failed to load all characteristics:', e);
      }
    };
    fetchAllChars();
  }, []);

  const addIndividualCharacteristic = (charId) => {
    if (!charId) return;
    const char = allCharacteristics.find(c => c.id === Number(charId));
    if (char && !characteristics.find(c => c.id === char.id)) {
      setCharacteristics([...characteristics, char]);
      setSelectedCharacteristicValues({
        ...selectedCharacteristicValues,
        [char.id]: null
      });
    }
  };

  const removeCharacteristic = (charId) => {
    setCharacteristics(characteristics.filter(c => c.id !== charId));
    const newVals = { ...selectedCharacteristicValues };
    delete newVals[charId];
    setSelectedCharacteristicValues(newVals);
  };

  const handleCharacteristicValueChange = (characteristicId, value, isCustom = false) => {
    setSelectedCharacteristicValues({
      ...selectedCharacteristicValues,
      [characteristicId]: isCustom ? { custom_value: value } : { value_id: value ? Number(value) : null },
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      // Prepare data for API
      const apiData = {
        code: form.code,
        name: form.name,
        material_type: form.materialType,
        category: form.category,
        base_uom: form.baseUOM,
        standard_cost: form.standardCost,
        scrap_percent: form.scrapPercent,
        lead_time_days: form.leadTimeDays,
        image_url: form.imageUrl,
        notes: form.notes,
        is_configurable: form.materialType === 'FG' ? form.is_configurable : false,
        characteristic_class_id: form.materialType === 'FG' ? form.characteristic_class_id : null,
      };
      
      // Create the material
      const materialRes = await axios.post(`${API}/materials`, apiData);
      const materialId = materialRes.data.id;

      // Add characteristic values
      if (form.materialType !== 'FG' && characteristics.length > 0) {
        for (const char of characteristics) {
          const charVal = selectedCharacteristicValues[char.id];
          if (charVal && (charVal.value_id || charVal.custom_value != null)) {
            try {
              await axios.post(
                `${API}/materials/${materialId}/characteristics`,
                {
                  characteristic_id: char.id,
                  value_id: charVal.value_id || null,
                  custom_value: charVal.custom_value != null ? String(charVal.custom_value) : null,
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
    <Modal title="Create New Material" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Material Code *" required>
            <input type="text" value={form.code}
              onChange={e => setForm({ ...form, code: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              required />
          </Field>
          <Field label="Material Type *">
            <select value={form.materialType}
              onChange={e => setForm({ ...form, materialType: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
              <option value="RM">Raw Material</option>
              <option value="SF">Semi-Finished</option>
              <option value="FG">Finished Good</option>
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
            <input type="number" value={form.leadTimeDays}
              onChange={e => setForm({ ...form, leadTimeDays: Number(e.target.value) })}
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
              <Field label="Characteristic Class *" required>
                <select 
                  value={form.characteristic_class_id || ""}
                  onChange={e => setForm({ ...form, characteristic_class_id: e.target.value ? Number(e.target.value) : null })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  disabled={loadingClasses}
                  required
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
              
              <div className="flex items-center gap-3 mt-4 mb-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_configurable}
                    onChange={e => setForm({ ...form, is_configurable: e.target.checked })}
                    className="w-4 h-4 rounded border-slate-300 pointer-events-auto"
                  />
                  <span className="text-sm font-semibold text-slate-700">Allow Custom Configuration in Orders (e.g., Make-to-Order)</span>
                </label>
              </div>
            </>
          ) : (
            <div className="mb-6 bg-slate-50 border border-slate-200 rounded-lg p-4">
              <p className="text-sm font-bold text-slate-700 mb-2">Associate Characteristics</p>
              <p className="text-xs text-slate-500 mb-3">Add characteristics directly to define the properties of this raw material or semi-finished good.</p>
              <div className="flex gap-2">
                <select 
                  onChange={(e) => { addIndividualCharacteristic(e.target.value); e.target.value = ""; }}
                  className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                  defaultValue=""
                >
                  <option value="" disabled>+ Pick a characteristic to add...</option>
                  {allCharacteristics.filter(c => !characteristics.find(sc => sc.id === c.id)).map(char => (
                    <option key={char.id} value={char.id}>{char.name} ({char.data_type})</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {form.materialType !== 'FG' && characteristics.length > 0 && (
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
                          {char.data_type === 'ENUM' || (char.data_type === 'STRING' && char.values && char.values.length > 0) ? (
                            <select
                              value={selectedCharacteristicValues[char.id]?.value_id || ""}
                              onChange={e => handleCharacteristicValueChange(char.id, e.target.value, false)}
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                            >
                              <option value="">Select {char.name}...</option>
                              {char.values?.map(value => (
                                <option key={value.id} value={value.id}>
                                  {value.value}
                                </option>
                              ))}
                            </select>
                          ) : char.data_type === 'BOOLEAN' ? (
                            <div className="flex items-center mt-2">
                              <input
                                type="checkbox"
                                checked={selectedCharacteristicValues[char.id]?.custom_value === 'true'}
                                onChange={e => handleCharacteristicValueChange(char.id, e.target.checked ? 'true' : 'false', true)}
                                className="w-4 h-4 rounded border-slate-300 text-indigo-600"
                              />
                              <span className="ml-2 text-sm text-slate-600">Yes</span>
                            </div>
                          ) : char.data_type === 'NUMBER' ? (
                            <input
                              type="number"
                              value={selectedCharacteristicValues[char.id]?.custom_value || ""}
                              onChange={e => handleCharacteristicValueChange(char.id, e.target.value, true)}
                              placeholder={`Enter ${char.name}...`}
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                            />
                          ) : (
                            <input
                              type="text"
                              value={selectedCharacteristicValues[char.id]?.custom_value || ""}
                              onChange={e => handleCharacteristicValueChange(char.id, e.target.value, true)}
                              placeholder={`Enter ${char.name}...`}
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                            />
                          )}
                          {form.materialType !== 'FG' && (
                            <button 
                              type="button" 
                              onClick={() => removeCharacteristic(char.id)}
                              className="text-xs text-red-500 hover:text-red-700 font-semibold mt-1"
                            >
                              Remove Characteristic
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No characteristics in this class</p>
                  )}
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
    <Modal title="Create BOM" onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          <Field label="Product (FG/SF) *" required>
            <select value={materialId} onChange={e => setMaterialId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" required>
              <option value="">Select Material</option>
              {finishedGoods.filter(m => !m.hasBOM).map(m => (
                <option key={m.id} value={m.id}>{m.code} - {m.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Output Qty">
            <input type="number" step="0.01" value={outputQty}
              onChange={e => setOutputQty(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          </Field>
          <Field label="Output UOM">
            <input type="text" value={outputUOM}
              onChange={e => setOutputUOM(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          </Field>
        </div>
        <Field label="Process Scrap Notes">
          <textarea rows={2} value={processScrapNotes}
            onChange={e => setProcessScrapNotes(e.target.value)}
            placeholder="e.g., 2-3% edge trim, startup loss"
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </Field>

        <div className="border-t border-slate-200 pt-4">
          <div className="flex items-center justify-between mb-3">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">BOM Components</label>
            <button type="button" onClick={addItem}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
              <Plus size={14} /> Add Component
            </button>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div className="col-span-4">
                  <select value={item.componentId}
                    onChange={e => updateItem(idx, "componentId", e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                    <option value="">Select Component</option>
                    {materials.filter(m => m.materialType !== "FG").map(m => (
                      <option key={m.id} value={m.id}>{m.code} - {m.name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <input type="number" step="0.001" placeholder="Qty" value={item.quantity}
                    onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div className="col-span-2">
                  <select value={item.uom}
                    onChange={e => updateItem(idx, "uom", e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                    <option>KG</option><option>Meter</option><option>NOS</option>
                    <option>Liter</option><option>MT</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <input type="number" step="0.1" placeholder="Scrap %" value={item.scrapPercent}
                    onChange={e => updateItem(idx, "scrapPercent", Number(e.target.value))}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div className="col-span-2 flex items-center justify-end">
                  {items.length > 1 && (
                    <button type="button" onClick={() => removeItem(idx)}
                      className="text-red-500 hover:text-red-700 p-1">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3 pt-4">
          <button type="button" onClick={onClose}
            className="flex-1 px-4 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit"
            className="flex-1 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl text-sm font-semibold shadow-lg hover:shadow-xl transition-all">
            Create BOM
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

function Modal({ title, onClose, wide, children }) {
  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div className={`bg-white rounded-2xl shadow-2xl ${wide ? "max-w-4xl" : "max-w-2xl"} w-full max-h-[90vh] flex flex-col`}>
        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center flex-shrink-0">
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

function countLevels(item, depth = 0) {
  if (!item.components || item.components.length === 0) return depth;
  return Math.max(...item.components.map(c => countLevels(c, depth + 1)));
}