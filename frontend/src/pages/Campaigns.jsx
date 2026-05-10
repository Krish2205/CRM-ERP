import { useEffect, useState, useMemo } from "react";
import Modal from "../components/shared/Modal";
import axios from "axios";
import {
  Plus,
  X,
  Pencil,
  Calendar,
  User,
  Tag,
  DollarSign,
  FileText,
  Megaphone,
  TrendingUp,
  TrendingDown,
  Target,
  Eye,
  Trash2,
  Filter,
  Download,
  BarChart3,
  RotateCcw,
  Info
} from "lucide-react";

const API = "http://localhost:8000/api/campaigns";

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");

  const [formData, setFormData] = useState({
    name: "",
    campaignOwner: "",
    type: "",
    status: "Planned",
    startDate: "",
    endDate: "",
    budgetedCost: "",
    actualCost: "",
    expectedRevenue: "",
    description: "",
  });

  async function fetchCampaigns() {
    try {
      const res = await axios.get(API);
      setCampaigns(res.data);
    } catch (error) {
      console.error("Error fetching campaigns:", error);
    }
  }

  useEffect(() => {
    fetchCampaigns();
  }, []);

  /* ================= ANALYTICS ================= */
  const analytics = useMemo(() => {
    const total = campaigns.length;
    const active = campaigns.filter(c => c.status === "Active").length;
    const planned = campaigns.filter(c => c.status === "Planned").length;
    const completed = campaigns.filter(c => c.status === "Completed").length;
    
    const totalBudget = campaigns.reduce((sum, c) => sum + (c.budgetedCost || 0), 0);
    const totalSpent = campaigns.reduce((sum, c) => sum + (c.actualCost || 0), 0);
    const totalRevenue = campaigns.reduce((sum, c) => sum + (c.expectedRevenue || 0), 0);
    
    const roi = totalSpent > 0 ? ((totalRevenue - totalSpent) / totalSpent) * 100 : 0;

    return {
      total,
      active,
      planned,
      completed,
      totalBudget,
      totalSpent,
      totalRevenue,
      roi,
      utilizationRate: totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0
    };
  }, [campaigns]);

  /* ================= FILTERING & SORTING ================= */
  const filteredCampaigns = useMemo(() => {
    let filtered = campaigns;

    // Search
    if (searchTerm) {
      filtered = filtered.filter(c =>
        c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.campaignOwner?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.type?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== "All") {
      filtered = filtered.filter(c => c.status === statusFilter);
    }

    // Type filter
    if (typeFilter !== "All") {
      filtered = filtered.filter(c => c.type === typeFilter);
    }

    // Sorting
    filtered = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "newest":
          return new Date(b.startDate) - new Date(a.startDate);
        case "oldest":
          return new Date(a.startDate) - new Date(b.startDate);
        case "budget-high":
          return (b.budgetedCost || 0) - (a.budgetedCost || 0);
        case "budget-low":
          return (a.budgetedCost || 0) - (b.budgetedCost || 0);
        case "roi": {
          const roiA = (a.expectedRevenue || 0) - (a.actualCost || 0);
          const roiB = (b.expectedRevenue || 0) - (b.actualCost || 0);
          return roiB - roiA;
        }
        default:
          return 0;
      }
    });

    return filtered;
  }, [campaigns, searchTerm, statusFilter, typeFilter, sortBy]);

  /* ================= CRUD OPERATIONS ================= */
  const openModal = (campaign = null) => {
    if (campaign) {
      setSelectedCampaign(campaign);
      setFormData({ ...campaign });
      setIsEditing(false);
    } else {
      setSelectedCampaign(null);
      setFormData({
        name: "",
        campaignOwner: "",
        type: "",
        status: "Planned",
        startDate: "",
        endDate: "",
        budgetedCost: "",
        actualCost: "",
        expectedRevenue: "",
        description: "",
      });
      setIsEditing(true);
    }
    setModalOpen(true);
  };

  const updateField = (name, value) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const saveCampaign = async () => {
    if (!formData.name || !formData.campaignOwner) {
      alert("Please fill in required fields");
      return;
    }

    const payload = {
      ...formData,
      budgetedCost: Number(formData.budgetedCost || 0),
      actualCost: Number(formData.actualCost || 0),
      expectedRevenue: Number(formData.expectedRevenue || 0),
    };

    try {
      if (selectedCampaign) {
        await axios.put(`${API}/${selectedCampaign.id}`, payload);
      } else {
        await axios.post(API, payload);
      }
      fetchCampaigns();
      setModalOpen(false);
    } catch (error) {
      alert("Error saving campaign: " + error.message);
    }
  };

  const deleteCampaign = async (id, permanent = false) => {
    const msg = permanent 
      ? "Permanently delete this campaign? This action is irreversible!"
      : "Archive this campaign? You can still view it in the list.";
    if (!confirm(msg)) return;

    try {
      const targetId = id || selectedCampaign?.id;
      await axios.delete(`${API}/${targetId}${permanent ? "?permanent=true" : ""}`);
      fetchCampaigns();
      setModalOpen(false);
    } catch (error) {
      alert("Error deleting campaign");
    }
  };

  const restoreCampaign = async (id) => {
    try {
      await axios.patch(`${API}/${id}/restore`);
      fetchCampaigns();
      setModalOpen(false);
    } catch (error) {
      alert("Error restoring campaign");
    }
  };

  /* ================= UI HELPERS ================= */
  const getStatusColor = (status) => {
    const colors = {
      Planned: "bg-amber-100 text-amber-700 border-amber-200",
      Active: "bg-emerald-100 text-emerald-700 border-emerald-200",
      Paused: "bg-orange-100 text-orange-700 border-orange-200",
      Completed: "bg-indigo-100 text-indigo-700 border-indigo-200",
    };
    return colors[status] || "bg-gray-100 text-gray-700";
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  const calculateROI = (campaign) => {
    const spent = campaign.actualCost || 0;
    const revenue = campaign.expectedRevenue || 0;
    if (spent === 0) return 0;
    return ((revenue - spent) / spent) * 100;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-4">
      <div className="max-w-7xl mx-auto">

        {/* ================= HEADER ================= */}
        <div className="mb-6">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight mb-0.5">
                Marketing Campaigns
              </h1>
              <p className="text-slate-600 text-sm">
                Track performance, budgets, and ROI across all campaigns
              </p>
            </div>
            <button
              onClick={() => openModal()}
              className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold shadow-lg shadow-indigo-100 hover:shadow-xl hover:scale-105 transition-all flex items-center gap-2"
            >
              <Plus size={18} />
              New Campaign
            </button>
          </div>

          {/* ================= ANALYTICS CARDS ================= */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <StatCard
              icon={<Target className="text-blue-600" />}
              label="Total Campaigns"
              value={analytics.total}
              subValue={`${analytics.active} active`}
              color="blue"
            />
            <StatCard
              icon={<DollarSign className="text-emerald-600" />}
              label="Total Budget"
              value={formatCurrency(analytics.totalBudget)}
              subValue={`${formatCurrency(analytics.totalSpent)} spent`}
              color="emerald"
              progress={analytics.utilizationRate}
            />
            <StatCard
              icon={<TrendingUp className="text-purple-600" />}
              label="Expected Revenue"
              value={formatCurrency(analytics.totalRevenue)}
              subValue={`${analytics.roi.toFixed(1)}% ROI`}
              color="purple"
            />
            <StatCard
              icon={<BarChart3 className="text-orange-600" />}
              label="Performance"
              value={`${analytics.completed}`}
              subValue={`${analytics.planned} planned`}
              color="orange"
            />
          </div>

          {/* ================= FILTERS & CONTROLS ================= */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {/* Search */}
              <div className="md:col-span-2">
                <input
                  type="text"
                  placeholder="Search campaigns, owners, or types..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
              </div>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
              >
                <option value="All">All Statuses</option>
                <option value="Planned">Planned</option>
                <option value="Active">Active</option>
                <option value="Paused">Paused</option>
                <option value="Completed">Completed</option>
              </select>

              {/* Type Filter */}
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
              >
                <option value="All">All Types</option>
                <option value="Email">Email</option>
                <option value="Social">Social Media</option>
                <option value="Event">Event</option>
                <option value="Content">Content Marketing</option>
                <option value="PPC">Pay-Per-Click</option>
              </select>

              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="budget-high">Highest Budget</option>
                <option value="budget-low">Lowest Budget</option>
                <option value="roi">Best ROI</option>
              </select>
            </div>
          </div>
        </div>

        {/* ================= CAMPAIGNS TABLE ================= */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th className="px-4 py-3">Campaign</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Timeline</th>
                <th className="px-4 py-3">Budget</th>
                <th className="px-4 py-3">Revenue</th>
                <th className="px-4 py-3">ROI</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCampaigns.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center text-slate-500">
                    {searchTerm || statusFilter !== "All" || typeFilter !== "All"
                      ? "No campaigns found matching your filters"
                      : "No campaigns yet. Create your first campaign to get started."}
                  </td>
                </tr>
              ) : (
                filteredCampaigns.map((campaign) => {
                  const roi = calculateROI(campaign);
                  const budgetUtilization = campaign.budgetedCost > 0
                    ? (campaign.actualCost / campaign.budgetedCost) * 100
                    : 0;

                  return (
                    <tr
                      key={campaign.id}
                      onClick={() => {
                        if (!campaign.is_active) return;
                        openModal(campaign);
                      }}
                      className={`transition-all group relative ${
                        campaign.is_active 
                          ? "hover:bg-slate-50 cursor-pointer" 
                          : "bg-slate-50 opacity-50 grayscale select-none"
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {campaign.name}
                        </div>
                        {campaign.type && (
                          <div className="text-xs text-slate-500 mt-1">
                            {campaign.type}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center text-white text-xs font-bold">
                            {campaign.campaignOwner?.charAt(0).toUpperCase()}
                          </div>
                          {campaign.campaignOwner}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        <div>{formatDate(campaign.startDate)}</div>
                        <div className="text-xs text-slate-400">
                          to {formatDate(campaign.endDate)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm font-semibold text-slate-900">
                          {formatCurrency(campaign.budgetedCost)}
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatCurrency(campaign.actualCost)} spent
                        </div>
                        {campaign.budgetedCost > 0 && (
                          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-1">
                            <div
                              className={`h-1.5 rounded-full ${
                                budgetUtilization > 100
                                  ? "bg-red-500"
                                  : budgetUtilization > 80
                                  ? "bg-orange-500"
                                  : "bg-emerald-500"
                              }`}
                              style={{ width: `${Math.min(budgetUtilization, 100)}%` }}
                            />
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm font-semibold text-emerald-700">
                          {formatCurrency(campaign.expectedRevenue)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className={`flex items-center gap-1 text-sm font-semibold ${
                          roi >= 0 ? "text-emerald-700" : "text-red-700"
                        }`}>
                          {roi >= 0 ? (
                            <TrendingUp size={14} />
                          ) : (
                            <TrendingDown size={14} />
                          )}
                          {roi.toFixed(1)}%
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full border ${getStatusColor(campaign.status)}`}>
                          {campaign.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          {campaign.is_active ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteCampaign(campaign.id);
                              }}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                              title="Archive Campaign"
                            >
                              <Trash2 size={16} />
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  restoreCampaign(campaign.id);
                                }}
                                className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                                title="Restore Campaign"
                              >
                                <RotateCcw size={16} />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteCampaign(campaign.id, true);
                                }}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                title="Permanently Delete"
                              >
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ================= CAMPAIGN MODAL ================= */}
      {modalOpen && (
        <CampaignModal
          selectedCampaign={selectedCampaign}
          formData={formData}
          isEditing={isEditing}
          setIsEditing={setIsEditing}
          updateField={updateField}
          saveCampaign={saveCampaign}
          setModalOpen={setModalOpen}
          formatCurrency={formatCurrency}
          deleteCampaign={deleteCampaign}
        />
      )}
    </div>
  );
}

function CampaignModal({
  selectedCampaign,
  formData,
  isEditing,
  setIsEditing,
  updateField,
  saveCampaign,
  setModalOpen,
  formatCurrency,
  deleteCampaign,
}) {
  const [tab, setTab] = useState("overview");

  return (
    <Modal
      isOpen={true}
      onClose={() => setModalOpen(false)}
      title={selectedCampaign ? (isEditing ? "Modify Strategy" : formData.name) : "Initiate Strategy"}
      subtitle={selectedCampaign ? `Operational ID: ${selectedCampaign.id}` : "Commercial Pipeline Entry"}
      size="lg"
      actions={
        <div className="flex gap-2">
          {selectedCampaign && !isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="h-12 px-6 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-slate-200 hover:bg-slate-800 transition-all flex items-center gap-3"
            >
              <Pencil size={14} strokeWidth={3} /> Modify Strategy
            </button>
          )}
          {selectedCampaign && !isEditing && selectedCampaign.is_active && (
            <button
              onClick={() => deleteCampaign(selectedCampaign.id)}
              className="h-12 px-6 bg-red-50 text-red-600 border border-red-100 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-red-100 transition-all flex items-center gap-3"
            >
              <Trash2 size={14} strokeWidth={3} /> Archive Strategy
            </button>
          )}
          {!selectedCampaign && (
            <button
              onClick={saveCampaign}
              className="h-12 px-8 bg-indigo-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all"
            >
              Launch Baseline
            </button>
          )}
        </div>
      }
    >
      <div className="p-8">

        {/* Tabs Bar */}
        {selectedCampaign && !isEditing && (
          <div className="flex gap-8 border-b border-slate-100 mb-8 overflow-x-auto no-scrollbar">
            {["overview", "financials", "metrics"].map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`py-4 text-[10px] font-black uppercase tracking-[0.2em] transition-all border-b-2 ${
                  tab === t
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-400 hover:text-slate-600"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/30">
          <div className="max-w-4xl mx-auto">
            {isEditing || !selectedCampaign ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <InputField icon={Megaphone} label="Campaign Name" name="name" value={formData.name} onChange={updateField} required />
                  <InputField icon={User} label="Campaign Owner" name="campaignOwner" value={formData.campaignOwner} onChange={updateField} required />
                  <SelectField icon={Tag} label="Campaign Type" name="type" value={formData.type} onChange={updateField} options={[
                    { value: "Email", label: "Email Marketing" }, { value: "Social", label: "Social Media" },
                    { value: "Event", label: "Event Marketing" }, { value: "Content", label: "Content Marketing" },
                    { value: "PPC", label: "Pay-Per-Click" }, { value: "SEO", label: "SEO Campaign" },
                  ]} />
                  <SelectField icon={Tag} label="Status" name="status" value={formData.status} onChange={updateField} options={[
                    { value: "Planned", label: "Planned" }, { value: "Active", label: "Active" },
                    { value: "Paused", label: "Paused" }, { value: "Completed", label: "Completed" },
                  ]} />
                  <InputField icon={Calendar} label="Start Date" name="startDate" type="date" value={formData.startDate} onChange={updateField} />
                  <InputField icon={Calendar} label="End Date" name="endDate" type="date" value={formData.endDate} onChange={updateField} />
                  <InputField icon={DollarSign} label="Budgeted Cost (₹)" name="budgetedCost" type="number" value={formData.budgetedCost} onChange={updateField} />
                  <InputField icon={DollarSign} label="Actual Cost (₹)" name="actualCost" type="number" value={formData.actualCost} onChange={updateField} />
                  <InputField icon={DollarSign} label="Expected Revenue (₹)" name="expectedRevenue" type="number" value={formData.expectedRevenue} onChange={updateField} />
                </div>
                <div className="space-y-2">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <FileText size={12} />
                    Description
                  </label>
                  <textarea value={formData.description} onChange={(e) => updateField("description", e.target.value)} rows={4}
                    className="w-full border border-slate-200 rounded-2xl px-5 py-4 text-sm transition-all focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                    placeholder="Campaign objectives..." />
                </div>

                {(isEditing || !selectedCampaign) && (
                  <div className="flex gap-4 pt-8 mt-8 border-t border-slate-100 items-center justify-end">
                    <button
                      onClick={() => {
                        if (!selectedCampaign) setModalOpen(false);
                        else setIsEditing(false);
                      }}
                      className="px-8 py-4 border border-slate-200 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:bg-slate-50 transition-all"
                    >
                      Discard Changes
                    </button>
                    <button onClick={saveCampaign} className="px-10 py-4 bg-indigo-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-2xl shadow-indigo-100 hover:bg-indigo-700 transition-all">
                      {selectedCampaign ? "Commit Strategy" : "Launch Baseline"}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {tab === "overview" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Identification</p>
                      <DetailItem icon={<User size={16} />} label="Owner" value={formData.campaignOwner} />
                      <DetailItem icon={<Calendar size={16} />} label="Timeline" value={`${formData.startDate || "N/A"} to ${formData.endDate || "N/A"}`} />
                    </div>
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Context</p>
                      <DetailItem icon={<Tag size={16} />} label="Type" value={formData.type} />
                      <DetailItem icon={<Info size={16} />} label="Status" value={formData.status} />
                    </div>
                    <div className="md:col-span-2 bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Campaign Description</p>
                      <p className="text-slate-600 italic leading-relaxed">{formData.description || "No detailed description provided."}</p>
                    </div>
                  </div>
                )}

                {tab === "financials" && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <FinanceCard label="Budgeted Cost" value={formData.budgetedCost} formatCurrency={formatCurrency} color="indigo" />
                    <FinanceCard label="Actual Cost" value={formData.actualCost} formatCurrency={formatCurrency} color="orange" />
                    <FinanceCard label="Expected Revenue" value={formData.expectedRevenue} formatCurrency={formatCurrency} color="emerald" />
                  </div>
                )}

                {tab === "metrics" && (
                  <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-8">Performance Analysis</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center divide-x divide-slate-100">
                      <div>
                        <p className="text-3xl font-black text-indigo-600 mb-1">
                          {((formData.actualCost / (formData.budgetedCost || 1)) * 100).toFixed(1)}%
                        </p>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Budget Utilization</p>
                      </div>
                      <div>
                        <p className="text-3xl font-black text-emerald-600 mb-1">
                          {((formData.expectedRevenue / (formData.actualCost || 1))).toFixed(2)}x
                        </p>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Return Ratio</p>
                      </div>
                      <div>
                        <p className="text-3xl font-black text-blue-600 mb-1">Active</p>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Campaign Health</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function DetailItem({ icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-1 text-slate-400">{icon}</div>
      <div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">{label}</p>
        <p className="text-sm font-bold text-slate-800">{value || "—"}</p>
      </div>
    </div>
  );
}

function FinanceCard({ label, value, formatCurrency, color }) {
  const colors = {
    indigo: "from-indigo-500 to-blue-600 text-white shadow-indigo-100",
    orange: "from-orange-400 to-red-500 text-white shadow-orange-100",
    emerald: "from-emerald-500 to-teal-600 text-white shadow-emerald-100",
  };
  return (
    <div className={`bg-gradient-to-br ${colors[color]} rounded-3xl p-8 shadow-xl`}>
      <p className="text-[10px] font-black uppercase tracking-widest opacity-60 mb-2">{label}</p>
      <p className="text-2xl font-black tracking-tighter">{formatCurrency(value)}</p>
    </div>
  );
}

/* ================= REUSABLE COMPONENTS ================= */

function StatCard({ icon, label, value, subValue, color, progress }) {
  const styles = {
    indigo: { badge: "bg-indigo-50", progress: "bg-indigo-500" },
    emerald: { badge: "bg-emerald-50", progress: "bg-emerald-500" },
    amber: { badge: "bg-amber-50", progress: "bg-amber-500" },
    blue: { badge: "bg-blue-50", progress: "bg-blue-500" },
    slate: { badge: "bg-slate-100", progress: "bg-slate-500" },
  };
  const palette = styles[color] || styles.slate;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className={`p-3 rounded-lg ${palette.badge}`}>
          {icon}
        </div>
      </div>
      <div className="text-2xl font-bold text-slate-900 mb-1">{value}</div>
      <div className="text-xs text-slate-600 mb-1 font-medium">{label}</div>
      <div className="text-xs text-slate-500">{subValue}</div>
      {progress !== undefined && (
        <div className="mt-3 w-full bg-slate-100 rounded-full h-1.5">
          <div
            className={`h-1.5 rounded-full ${palette.progress}`}
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}

function InputField({ icon: Icon, label, name, type = "text", value, onChange, disabled, required }) {
  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider flex items-center gap-2">
        <Icon size={14} />
        {label}
        {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type={type}
        value={value || ""}
        disabled={disabled}
        onChange={(e) => onChange(name, e.target.value)}
        className={`w-full border rounded-lg px-4 py-2.5 text-sm transition-all outline-none ${
          disabled
            ? "border-transparent bg-slate-50 text-slate-700"
            : "border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm"
        }`}
      />
    </div>
  );
}

function SelectField({ icon: Icon, label, name, value, onChange, disabled, options }) {
  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider flex items-center gap-2">
        <Icon size={14} />
        {label}
      </label>
      <select
        value={value || ""}
        disabled={disabled}
        onChange={(e) => onChange(name, e.target.value)}
        className={`w-full border rounded-lg px-4 py-2.5 text-sm transition-all outline-none ${
          disabled
            ? "border-transparent bg-slate-50 text-slate-700"
            : "border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm"
        }`}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function MetricCard({ label, value, subValue, trend }) {
  return (
    <div className="bg-white rounded-lg p-4 border border-slate-200">
      <div className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
        {label}
      </div>
      <div className={`text-2xl font-bold mb-1 ${
        trend === "up" ? "text-emerald-700" : trend === "down" ? "text-red-700" : "text-slate-900"
      }`}>
        {trend === "up" && <TrendingUp size={16} className="inline mr-1" />}
        {trend === "down" && <TrendingDown size={16} className="inline mr-1" />}
        {value}
      </div>
      <div className="text-xs text-slate-500">{subValue}</div>
    </div>
  );
}
