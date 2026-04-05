import { useEffect, useState, useMemo } from "react";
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
  const [viewMode, setViewMode] = useState("table"); // table or cards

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

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const fetchCampaigns = async () => {
    try {
      const res = await axios.get(API);
      setCampaigns(res.data);
    } catch (error) {
      console.error("Error fetching campaigns:", error);
    }
  };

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
        case "roi":
          const roiA = (a.expectedRevenue || 0) - (a.actualCost || 0);
          const roiB = (b.expectedRevenue || 0) - (b.actualCost || 0);
          return roiB - roiA;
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

  const deleteCampaign = async () => {
    if (!confirm("Delete this campaign? This action cannot be undone.")) return;

    try {
      await axios.delete(`${API}/${selectedCampaign.id}`);
      fetchCampaigns();
      setModalOpen(false);
    } catch (error) {
      alert("Error deleting campaign");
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 p-6">
      <div className="max-w-7xl mx-auto">

        {/* ================= HEADER ================= */}
        <div className="mb-8">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-4xl font-bold text-slate-900 mb-2 tracking-tight">
                Marketing Campaigns
              </h1>
              <p className="text-slate-600">
                Track performance, budgets, and ROI across all campaigns
              </p>
            </div>
            <button
              onClick={() => openModal()}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-3 rounded-xl font-semibold shadow-lg shadow-blue-200 hover:shadow-xl hover:scale-105 transition-all duration-200 flex items-center gap-2"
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
                <th className="px-6 py-4">Campaign</th>
                <th className="px-6 py-4">Owner</th>
                <th className="px-6 py-4">Timeline</th>
                <th className="px-6 py-4">Budget</th>
                <th className="px-6 py-4">Revenue</th>
                <th className="px-6 py-4">ROI</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCampaigns.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-6 py-12 text-center text-slate-500">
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
                      className="hover:bg-slate-50 transition-colors group"
                    >
                      <td className="px-6 py-4">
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
                      <td className="px-6 py-4">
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
                      <td className="px-6 py-4">
                        <div className="text-sm font-semibold text-emerald-700">
                          {formatCurrency(campaign.expectedRevenue)}
                        </div>
                      </td>
                      <td className="px-6 py-4">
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
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full border ${getStatusColor(campaign.status)}`}>
                          {campaign.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => openModal(campaign)}
                            className="text-blue-600 hover:text-blue-700 p-1 rounded-lg hover:bg-blue-50 transition-colors"
                            title="View Details"
                          >
                            <Eye size={16} />
                          </button>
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
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">

            {/* Modal Header */}
            <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-gradient-to-r from-slate-50 to-white">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  {selectedCampaign ? formData.name || "Campaign Details" : "New Campaign"}
                </h2>
                <p className="text-slate-500 text-sm mt-1">
                  {selectedCampaign && formData.type}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {selectedCampaign && !isEditing && (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-slate-800 transition-all flex items-center gap-2"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                )}
                <button
                  onClick={() => setModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-2 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-8 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <InputField
                  icon={Megaphone}
                  label="Campaign Name"
                  name="name"
                  value={formData.name}
                  onChange={updateField}
                  disabled={!isEditing && selectedCampaign}
                  required
                />

                <InputField
                  icon={User}
                  label="Campaign Owner"
                  name="campaignOwner"
                  value={formData.campaignOwner}
                  onChange={updateField}
                  disabled={!isEditing && selectedCampaign}
                  required
                />

                <SelectField
                  icon={Tag}
                  label="Campaign Type"
                  name="type"
                  value={formData.type}
                  onChange={updateField}
                  disabled={!isEditing && selectedCampaign}
                  options={[
                    { value: "", label: "Select Type" },
                    { value: "Email", label: "Email Marketing" },
                    { value: "Social", label: "Social Media" },
                    { value: "Event", label: "Event Marketing" },
                    { value: "Content", label: "Content Marketing" },
                    { value: "PPC", label: "Pay-Per-Click" },
                    { value: "SEO", label: "SEO Campaign" },
                  ]}
                />

                <SelectField
                  icon={Tag}
                  label="Status"
                  name="status"
                  value={formData.status}
                  onChange={updateField}
                  disabled={!isEditing && selectedCampaign}
                  options={[
                    { value: "Planned", label: "Planned" },
                    { value: "Active", label: "Active" },
                    { value: "Paused", label: "Paused" },
                    { value: "Completed", label: "Completed" },
                  ]}
                />

                <InputField
                  icon={Calendar}
                  label="Start Date"
                  name="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={updateField}
                  disabled={!isEditing && selectedCampaign}
                />

                <InputField
                  icon={Calendar}
                  label="End Date"
                  name="endDate"
                  type="date"
                  value={formData.endDate}
                  onChange={updateField}
                  disabled={!isEditing && selectedCampaign}
                />

                <InputField
                  icon={DollarSign}
                  label="Budgeted Cost (₹)"
                  name="budgetedCost"
                  type="number"
                  value={formData.budgetedCost}
                  onChange={updateField}
                  disabled={!isEditing && selectedCampaign}
                />

                <InputField
                  icon={DollarSign}
                  label="Actual Cost (₹)"
                  name="actualCost"
                  type="number"
                  value={formData.actualCost}
                  onChange={updateField}
                  disabled={!isEditing && selectedCampaign}
                />

                <InputField
                  icon={DollarSign}
                  label="Expected Revenue (₹)"
                  name="expectedRevenue"
                  type="number"
                  value={formData.expectedRevenue}
                  onChange={updateField}
                  disabled={!isEditing && selectedCampaign}
                />

                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-2">
                    <FileText size={14} />
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    disabled={!isEditing && selectedCampaign}
                    onChange={(e) => updateField("description", e.target.value)}
                    rows={4}
                    className={`w-full border rounded-lg px-4 py-3 text-sm transition-all outline-none ${
                      isEditing || !selectedCampaign
                        ? "border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                        : "border-transparent bg-slate-50 text-slate-700"
                    }`}
                    placeholder="Campaign objectives, target audience, key messages..."
                  />
                </div>
              </div>

              {/* Campaign Metrics Preview */}
              {selectedCampaign && !isEditing && (
                <div className="mt-8 p-6 bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl border border-slate-200">
                  <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-4">
                    Campaign Metrics
                  </h3>
                  <div className="grid grid-cols-3 gap-6">
                    <MetricCard
                      label="Budget Utilization"
                      value={`${((formData.actualCost / formData.budgetedCost) * 100).toFixed(1)}%`}
                      subValue={`${formatCurrency(formData.actualCost)} / ${formatCurrency(formData.budgetedCost)}`}
                    />
                    <MetricCard
                      label="Expected ROI"
                      value={`${calculateROI(formData).toFixed(1)}%`}
                      subValue={`Revenue - Cost`}
                      trend={calculateROI(formData) >= 0 ? "up" : "down"}
                    />
                    <MetricCard
                      label="Net Profit"
                      value={formatCurrency(formData.expectedRevenue - formData.actualCost)}
                      subValue={`Projected`}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-8 py-6 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
              <div>
                {selectedCampaign && (
                  <button
                    onClick={deleteCampaign}
                    className="px-5 py-2 text-sm font-semibold text-red-600 border border-red-200 rounded-xl hover:bg-red-50 transition-all flex items-center gap-2"
                  >
                    <Trash2 size={14} />
                    Delete Campaign
                  </button>
                )}
              </div>

              <div className="flex gap-3">
                {(isEditing || !selectedCampaign) && (
                  <>
                    <button
                      onClick={() => {
                        if (selectedCampaign) {
                          setIsEditing(false);
                          setFormData({ ...selectedCampaign });
                        } else {
                          setModalOpen(false);
                        }
                      }}
                      className="px-6 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={saveCampaign}
                      className="px-8 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-sm font-semibold shadow-lg hover:shadow-xl transition-all"
                    >
                      {selectedCampaign ? "Save Changes" : "Create Campaign"}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= REUSABLE COMPONENTS ================= */

function StatCard({ icon, label, value, subValue, color, progress }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className={`p-3 rounded-lg bg-${color}-50`}>
          {icon}
        </div>
      </div>
      <div className="text-2xl font-bold text-slate-900 mb-1">{value}</div>
      <div className="text-xs text-slate-600 mb-1 font-medium">{label}</div>
      <div className="text-xs text-slate-500">{subValue}</div>
      {progress !== undefined && (
        <div className="mt-3 w-full bg-slate-100 rounded-full h-1.5">
          <div
            className={`h-1.5 rounded-full bg-${color}-500`}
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
