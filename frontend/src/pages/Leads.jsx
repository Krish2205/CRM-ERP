import { useEffect, useState, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  X,
  Pencil,
  Mail,
  Phone,
  Building2,
  Briefcase,
  User,
  Tag,
  Users,
  TrendingUp,
  Target,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Calendar,
  FileText,
  Trash2,
  Eye,
} from "lucide-react";

const API_URL = "http://localhost:8000/api/leads";
const ITEMS_PER_PAGE = 10;

export default function Leads() {
  const [leads, setLeads] = useState([]);
  const [selectedLead, setSelectedLead] = useState(null);
  const [editLead, setEditLead] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState("All");
  const [assignedFilter, setAssignedFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);

  const [errors, setErrors] = useState({});
  const [shake, setShake] = useState(false);

  const [newLead, setNewLead] = useState({
    name: "",
    email: "",
    phone: "",
    jobTitle: "",
    company: "",
    companyAddress: "",
    pincode: "",
    leadSource: "",
    leadStatus: "New",
    assignedTo: "",
    type: "",
    description: "",
  });

  const leadSources = ["Website", "LinkedIn", "Referral", "Cold Call", "Event", "Partner"];
  const stages = ["New", "Contacted", "Qualified", "Negotiation", "Won", "Lost"];
  const teamMembers = ["Krish", "Rahul", "Priya", "Amit", "Sneha"];
  const leadTypes = ["Cold", "Warm", "Hot"];

  useEffect(() => {
    fetchLeads();
  }, []);

  const fetchLeads = async () => {
    try {
      const res = await axios.get(API_URL);
      setLeads(res.data);
    } catch (err) {
      console.error("Fetch Error:", err);
    }
  };

  /* ================= ANALYTICS ================= */
  const analytics = useMemo(() => {
    const total = leads.length;
    const newLeads = leads.filter(l => l.leadStatus === "New").length;
    const qualified = leads.filter(l => l.leadStatus === "Qualified").length;
    const won = leads.filter(l => l.leadStatus === "Won").length;
    const lost = leads.filter(l => l.leadStatus === "Lost").length;

    const conversionRate = total > 0 ? (won / total) * 100 : 0;
    
    // Recent activity (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentLeads = leads.filter(l => 
      l.createdAt && new Date(l.createdAt) > sevenDaysAgo
    ).length;

    return {
      total,
      newLeads,
      qualified,
      won,
      lost,
      conversionRate,
      recentLeads,
    };
  }, [leads]);

  /* ================= FILTERING & SORTING ================= */
  const filteredLeads = useMemo(() => {
    let filtered = leads;

    // Search
    if (search) {
      filtered = filtered.filter((lead) =>
        lead.name?.toLowerCase().includes(search.toLowerCase()) ||
        lead.email?.toLowerCase().includes(search.toLowerCase()) ||
        lead.company?.toLowerCase().includes(search.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== "All") {
      filtered = filtered.filter((lead) => lead.leadStatus === statusFilter);
    }

    // Source filter
    if (sourceFilter !== "All") {
      filtered = filtered.filter((lead) => lead.leadSource === sourceFilter);
    }

    // Assigned filter
    if (assignedFilter !== "All") {
      filtered = filtered.filter((lead) => lead.assignedTo === assignedFilter);
    }

    // Sorting
    filtered = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "newest":
          return new Date(b.createdAt) - new Date(a.createdAt);
        case "oldest":
          return new Date(a.createdAt) - new Date(b.createdAt);
        case "name":
          return (a.name || "").localeCompare(b.name || "");
        case "company":
          return (a.company || "").localeCompare(b.company || "");
        default:
          return 0;
      }
    });

    return filtered;
  }, [leads, search, statusFilter, sourceFilter, assignedFilter, sortBy]);

  const totalPages = Math.ceil(filteredLeads.length / ITEMS_PER_PAGE);
  const paginatedLeads = filteredLeads.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  /* ================= VALIDATION ================= */
  const validateLead = (leadData) => {
    const newErrors = {};
    
    if (!leadData.name?.trim()) newErrors.name = "Required";
    if (!leadData.company?.trim()) newErrors.company = "Required";

    if (!leadData.email?.trim()) {
      newErrors.email = "Required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadData.email)) {
      newErrors.email = "Invalid email";
    }

    if (leadData.phone && !/^[0-9]{7,15}$/.test(leadData.phone.replace(/[\s-]/g, ""))) {
      newErrors.phone = "7–15 digits";
    }

    if (!leadData.leadSource) newErrors.leadSource = "Required";
    if (!leadData.leadStatus) newErrors.leadStatus = "Required";
    if (!leadData.assignedTo) newErrors.assignedTo = "Required";
    if (!leadData.type) newErrors.type = "Required";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /* ================= CRUD OPERATIONS ================= */
  const addLead = async () => {
    if (!validateLead(newLead)) {
      setShake(true);
      setTimeout(() => setShake(false), 400);
      return;
    }

    try {
      await axios.post(API_URL, newLead);
      fetchLeads();
      setShowAddModal(false);
      setErrors({});
      setNewLead({
        name: "",
        email: "",
        phone: "",
        jobTitle: "",
        company: "",
        companyAddress: "",
        pincode: "",
        leadSource: "",
        leadStatus: "New",
        assignedTo: "",
        type: "",
        description: "",
      });
    } catch (e) {
      console.error(e);
      alert("Error creating lead");
    }
  };

  const updateLead = async () => {
    if (!validateLead(editLead)) {
      setShake(true);
      setTimeout(() => setShake(false), 400);
      return;
    }

    try {
      const updated = { ...editLead, updatedAt: new Date().toISOString() };
      await axios.put(`${API_URL}/${editLead.id}`, updated);
      setSelectedLead(updated);
      setIsEditing(false);
      fetchLeads();
    } catch (e) {
      console.error(e);
      alert("Error updating lead");
    }
  };

  const deleteLead = async (id, permanent = false) => {
    const msg = permanent 
      ? "Permanently delete this lead? This action is irreversible!"
      : "Archive this lead? You can still view it in the list.";
    if (!confirm(msg)) return;

    try {
      await axios.delete(`${API_URL}/${id}${permanent ? "?permanent=true" : ""}`);
      fetchLeads();
      if (selectedLead?.id === id) setSelectedLead(null);
    } catch (e) {
      console.error(e);
      alert("Error deleting lead");
    }
  };

  /* ================= UI HELPERS ================= */
  const getStatusIcon = (status) => {
    const icons = {
      New: <AlertCircle size={14} className="text-blue-600" />,
      Contacted: <Clock size={14} className="text-amber-600" />,
      Qualified: <CheckCircle2 size={14} className="text-emerald-600" />,
      Negotiation: <Target size={14} className="text-purple-600" />,
      Won: <CheckCircle2 size={14} className="text-emerald-600" />,
      Lost: <XCircle size={14} className="text-red-600" />,
    };
    return icons[status] || null;
  };

  const getStatusColor = (status) => {
    const colors = {
      New: "bg-blue-100 text-blue-700 border-blue-200",
      Contacted: "bg-amber-100 text-amber-700 border-amber-200",
      Qualified: "bg-emerald-100 text-emerald-700 border-emerald-200",
      Negotiation: "bg-purple-100 text-purple-700 border-purple-200",
      Won: "bg-emerald-100 text-emerald-700 border-emerald-200",
      Lost: "bg-red-100 text-red-700 border-red-200",
    };
    return colors[status] || "bg-gray-100 text-gray-700";
  };

  const getTypeColor = (type) => {
    const colors = {
      Hot: "bg-red-100 text-red-700",
      Warm: "bg-orange-100 text-orange-700",
      Cold: "bg-blue-100 text-blue-700",
    };
    return colors[type] || "bg-gray-100 text-gray-700";
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-purple-50 p-4">
      <div className="max-w-7xl mx-auto">

        {/* ================= HEADER ================= */}
        <div className="mb-8">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 mb-0.5 tracking-tight">
                Sales Leads
              </h1>
              <p className="text-slate-500 text-xs">
                Manage your full sales pipeline and track lead progression
              </p>
            </div>
            <button
              onClick={() => {
                setErrors({});
                setShowAddModal(true);
              }}
              className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-lg shadow-purple-200 hover:shadow-xl hover:scale-105 transition-all duration-200 flex items-center gap-2"
            >
              <Plus size={18} />
              Add Lead
            </button>
          </div>

          {/* ================= ANALYTICS CARDS ================= */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <StatCard
              icon={<Users className="text-purple-600" />}
              label="Total Leads"
              value={analytics.total}
              subValue={`${analytics.recentLeads} this week`}
              color="purple"
            />
            <StatCard
              icon={<AlertCircle className="text-blue-600" />}
              label="New Leads"
              value={analytics.newLeads}
              subValue="Awaiting contact"
              color="blue"
            />
            <StatCard
              icon={<Target className="text-emerald-600" />}
              label="Qualified"
              value={analytics.qualified}
              subValue="Ready to convert"
              color="emerald"
            />
            <StatCard
              icon={<TrendingUp className="text-indigo-600" />}
              label="Conversion Rate"
              value={`${analytics.conversionRate.toFixed(1)}%`}
              subValue={`${analytics.won} won / ${analytics.lost} lost`}
              color="indigo"
            />
          </div>

          {/* ================= FILTERS & CONTROLS ================= */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
            <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
              {/* Search */}
              <div className="md:col-span-2">
                <input
                  type="text"
                  placeholder="Search leads by name, email, or company..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                />
              </div>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white"
              >
                <option value="All">All Statuses</option>
                {stages.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              {/* Source Filter */}
              <select
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white"
              >
                <option value="All">All Sources</option>
                {leadSources.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              {/* Assigned Filter */}
              <select
                value={assignedFilter}
                onChange={(e) => {
                  setAssignedFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white"
              >
                <option value="All">All Assignees</option>
                {teamMembers.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name">Name (A-Z)</option>
                <option value="company">Company (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* ================= LEADS TABLE ================= */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th className="px-3 py-2">Lead Info</th>
                <th className="px-3 py-2">Company</th>
                <th className="px-3 py-2">Contact</th>
                <th className="px-3 py-2">Source</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Assigned To</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedLeads.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center text-slate-500">
                    {search || statusFilter !== "All" || sourceFilter !== "All"
                      ? "No leads found matching your filters"
                      : "No leads yet. Add your first lead to get started."}
                  </td>
                </tr>
              ) : (
                paginatedLeads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => {
                      if (!lead.is_active) return;
                      setSelectedLead(lead);
                      setEditLead({ ...lead });
                      setIsEditing(false);
                    }}
                    className={`transition-all group relative ${
                      lead.is_active 
                        ? "hover:bg-slate-50 cursor-pointer" 
                        : "bg-slate-50 opacity-50 grayscale select-none"
                    }`}
                  >
                    {!lead.is_active && (
                      <div className="absolute inset-0 flex items-center justify-end px-4 z-10 pointer-events-none group-hover:pointer-events-auto opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteLead(lead.id, true);
                          }}
                          className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors shadow-sm cursor-pointer"
                          title="Permanently Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    )}
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center text-white text-sm font-bold shadow-md">
                          {lead.name?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            {lead.name}
                          </div>
                          {lead.jobTitle && (
                            <div className="text-xs text-slate-500">
                              {lead.jobTitle}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2 text-sm text-slate-700 font-medium">
                        <Building2 size={14} className="text-slate-400" />
                        {lead.company || "—"}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="space-y-1">
                        {lead.email && (
                          <div className="flex items-center gap-2 text-xs text-slate-600">
                            <Mail size={12} className="text-slate-400" />
                            {lead.email}
                          </div>
                        )}
                        {lead.phone && (
                          <div className="flex items-center gap-2 text-xs text-slate-600">
                            <Phone size={12} className="text-slate-400" />
                            {lead.phone}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className="inline-flex px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-100 text-slate-700">
                        {lead.leadSource || "—"}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full border ${getStatusColor(lead.leadStatus)}`}>
                        {getStatusIcon(lead.leadStatus)}
                        {lead.leadStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex px-2.5 py-1 text-xs font-semibold rounded-lg ${getTypeColor(lead.type)}`}>
                        {lead.type || "—"}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2 text-sm text-slate-700 font-medium">
                        <User size={14} className="text-slate-400" />
                        {lead.assignedTo || "Unassigned"}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ================= PAGINATION ================= */}
        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-6">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-4 py-2 rounded-lg text-sm font-semibold border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              Previous
            </button>
            
            {Array.from({ length: totalPages }, (_, i) => (
              <button
                key={i}
                onClick={() => setCurrentPage(i + 1)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  currentPage === i + 1
                    ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg"
                    : "border border-slate-200 hover:bg-slate-50"
                }`}
              >
                {i + 1}
              </button>
            ))}

            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-4 py-2 rounded-lg text-sm font-semibold border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* ================= ADD LEAD MODAL ================= */}
      {showAddModal && (
        <AddLeadModal
          newLead={newLead}
          setNewLead={setNewLead}
          addLead={addLead}
          setShowAddModal={setShowAddModal}
          errors={errors}
          shake={shake}
          leadSources={leadSources}
          stages={stages}
          teamMembers={teamMembers}
          leadTypes={leadTypes}
        />
      )}

      {/* ================= LEAD DETAIL MODAL ================= */}
      {selectedLead && (
        <LeadDetailModal
          selectedLead={selectedLead}
          setSelectedLead={setSelectedLead}
          isEditing={isEditing}
          setIsEditing={setIsEditing}
          editLead={editLead}
          setEditLead={setEditLead}
          updateLead={updateLead}
          deleteLead={deleteLead}
          errors={errors}
          shake={shake}
          leadSources={leadSources}
          stages={stages}
          teamMembers={teamMembers}
          leadTypes={leadTypes}
          getStatusColor={getStatusColor}
          getStatusIcon={getStatusIcon}
          getTypeColor={getTypeColor}
          formatDate={formatDate}
        />
      )}
    </div>
  );
}

/* ================= REUSABLE COMPONENTS ================= */

function StatCard({ icon, label, value, subValue, color }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className={`p-3 rounded-lg bg-${color}-50`}>{icon}</div>
      </div>
      <div className="text-xl font-bold text-slate-900 mb-0.5">{value}</div>
      <div className="text-xs text-slate-600 mb-1 font-medium">{label}</div>
      <div className="text-xs text-slate-500">{subValue}</div>
    </div>
  );
}

function AddLeadModal({
  newLead,
  setNewLead,
  addLead,
  setShowAddModal,
  errors,
  shake,
  leadSources,
  stages,
  teamMembers,
  leadTypes,
}) {
  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div
        className={`bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col ${
          shake ? "animate-shake" : ""
        }`}
      >
        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-gradient-to-r from-slate-50 to-white">
          <h2 className="text-xl font-bold text-slate-900">Add New Lead</h2>
          <button
            onClick={() => setShowAddModal(false)}
            className="text-slate-400 hover:text-slate-600 p-2 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField
              label="Full Name"
              field="name"
              value={newLead.name}
              onChange={(field, value) => setNewLead({ ...newLead, [field]: value })}
              error={errors.name}
              required
            />
            <InputField
              label="Email Address"
              field="email"
              type="email"
              value={newLead.email}
              onChange={(field, value) => setNewLead({ ...newLead, [field]: value })}
              error={errors.email}
              required
            />
            <InputField
              label="Phone Number"
              field="phone"
              value={newLead.phone}
              onChange={(field, value) => setNewLead({ ...newLead, [field]: value })}
              error={errors.phone}
            />
            <InputField
              label="Job Title"
              field="jobTitle"
              value={newLead.jobTitle}
              onChange={(field, value) => setNewLead({ ...newLead, [field]: value })}
            />
            <InputField
              label="Company"
              field="company"
              value={newLead.company}
              onChange={(field, value) => setNewLead({ ...newLead, [field]: value })}
              error={errors.company}
              required
            />
            <InputField
              label="Pincode"
              field="pincode"
              value={newLead.pincode}
              onChange={(field, value) => setNewLead({ ...newLead, [field]: value })}
            />
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                Company Address
              </label>
              <textarea
                rows={2}
                value={newLead.companyAddress || ""}
                onChange={(e) =>
                  setNewLead({ ...newLead, companyAddress: e.target.value })
                }
                className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                placeholder="Enter company's physical address..."
              />
            </div>
            <SelectField
              label="Lead Source"
              field="leadSource"
              value={newLead.leadSource}
              onChange={(field, value) => setNewLead({ ...newLead, [field]: value })}
              options={leadSources}
              error={errors.leadSource}
              required
            />
            <SelectField
              label="Lead Status"
              field="leadStatus"
              value={newLead.leadStatus}
              onChange={(field, value) => setNewLead({ ...newLead, [field]: value })}
              options={stages}
              error={errors.leadStatus}
              required
            />
            <SelectField
              label="Assigned To"
              field="assignedTo"
              value={newLead.assignedTo}
              onChange={(field, value) => setNewLead({ ...newLead, [field]: value })}
              options={teamMembers}
              error={errors.assignedTo}
              required
            />
            <SelectField
              label="Lead Type"
              field="type"
              value={newLead.type}
              onChange={(field, value) => setNewLead({ ...newLead, [field]: value })}
              options={leadTypes}
              error={errors.type}
              required
            />
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                Description / Notes
              </label>
              <textarea
                rows={3}
                value={newLead.description || ""}
                onChange={(e) =>
                  setNewLead({ ...newLead, description: e.target.value })
                }
                className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                placeholder="Add any additional notes about this lead..."
              />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
          <button
            onClick={() => setShowAddModal(false)}
            className="px-6 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={addLead}
            className="px-8 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl text-sm font-semibold shadow-lg hover:shadow-xl transition-all"
          >
            Create Lead
          </button>
        </div>
      </div>
    </div>
  );
}

function LeadDetailModal({
  selectedLead,
  setSelectedLead,
  isEditing,
  setIsEditing,
  editLead,
  setEditLead,
  updateLead,
  deleteLead,
  errors,
  shake,
  leadSources,
  stages,
  teamMembers,
  leadTypes,
  getStatusColor,
  getStatusIcon,
  getTypeColor,
  formatDate,
}) {
  const [tab, setTab] = useState("overview");

  if (!selectedLead) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[110] p-4">
      <div 
        className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden max-h-[95vh] flex flex-col scale-in-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 to-white">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xl shadow-lg shadow-purple-200 uppercase">
              {selectedLead.name?.charAt(0)}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900">{selectedLead.name}</h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-purple-600 font-bold text-xs uppercase tracking-wider">{selectedLead.company}</span>
                <span className="text-slate-300">•</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getStatusColor(selectedLead.Status)} bg-white`}>
                  {selectedLead.leadStatus}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={() => setSelectedLead(null)}
            className="h-10 w-10 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 transition-all"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs Bar */}
        {!isEditing && (
          <div className="px-8 border-b border-slate-100 flex gap-8 bg-white flex-shrink-0">
            {["overview", "address", "timeline"].map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`py-4 text-xs font-bold uppercase tracking-widest border-b-2 transition-all ${
                  tab === t
                    ? "border-purple-600 text-purple-600"
                    : "border-transparent text-slate-400 hover:text-slate-600"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/30">
          {!isEditing ? (
            <div className="max-w-3xl mx-auto space-y-6">
              {tab === "overview" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Section title="Contact Information">
                    <div className="space-y-4">
                      <InfoItem icon={<Mail size={16} />} label="Email" value={selectedLead.email} />
                      <InfoItem icon={<Phone size={16} />} label="Phone" value={selectedLead.phone} />
                      <InfoItem icon={<Briefcase size={16} />} label="Job Title" value={selectedLead.jobTitle} />
                    </div>
                  </Section>
                  <Section title="Source & Assignment">
                    <div className="space-y-4">
                      <InfoItem icon={<Tag size={16} />} label="Source" value={selectedLead.leadSource} />
                      <InfoItem icon={<User size={16} />} label="Assigned To" value={selectedLead.assignedTo} />
                      <InfoItem icon={<Tag size={16} />} label="Lead Type" value={selectedLead.type} />
                    </div>
                  </Section>
                  <div className="md:col-span-2">
                    <Section title="Description / Notes">
                      <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-600 leading-relaxed shadow-sm italic">
                        {selectedLead.description || "No description provided for this lead."}
                      </div>
                    </Section>
                  </div>
                </div>
              )}

              {tab === "address" && (
                <div className="space-y-6">
                  <Section title="Company Address">
                    <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
                      <div className="flex items-start gap-4 mb-6">
                        <div className="p-3 bg-purple-50 rounded-xl text-purple-600">
                          <Building2 size={24} />
                        </div>
                        <div>
                          <p className="text-lg font-bold text-slate-900">{selectedLead.company}</p>
                          <p className="text-sm text-slate-500">Corporate HQ / Office</p>
                        </div>
                      </div>
                      <div className="space-y-4 pt-4 border-t border-slate-100">
                        <InfoItem icon={<Building2 size={16} />} label="Street Address" value={selectedLead.companyAddress} />
                        <InfoItem icon={<Tag size={16} />} label="Pincode" value={selectedLead.pincode} />
                      </div>
                    </div>
                  </Section>
                </div>
              )}

              {tab === "timeline" && (
                <Section title="Activity History">
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
                    <div className="space-y-6">
                      <TimelineItem
                        icon={<Plus size={16} />}
                        text="Lead was initialized in the system"
                        date={selectedLead.createdAt}
                      />
                      {selectedLead.updatedAt && (
                        <TimelineItem
                          icon={<Pencil size={16} />}
                          text="Lead profile was updated"
                          date={selectedLead.updatedAt}
                        />
                      )}
                    </div>
                  </div>
                </Section>
              )}

              {/* Action Buttons (Footer-like) */}
              <div className="flex gap-4 pt-8">
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex-1 bg-gradient-to-r from-purple-600 to-indigo-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-purple-200 hover:shadow-xl hover:scale-[1.02] transition-all"
                >
                  Edit Information
                </button>
                <button
                  onClick={() => deleteLead(selectedLead.id)}
                  className="px-6 py-4 border-2 border-red-50 text-red-500 hover:bg-red-50 rounded-2xl transition-all flex items-center justify-center gap-2 font-bold"
                  title="Delete Lead"
                >
                  <Trash2 size={20} />
                </button>
              </div>
            </div>
          ) : (
            <div className={`max-w-2xl mx-auto space-y-6 ${shake ? "animate-shake" : ""}`}>
              <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                <h3 className="text-lg font-bold text-slate-900 mb-6">Edit Lead Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <InputField
                    label="Full Name"
                    field="name"
                    value={editLead.name}
                    onChange={(field, value) => setEditLead({ ...editLead, [field]: value })}
                    error={errors.name}
                    required
                  />
                  <InputField
                    label="Email"
                    field="email"
                    type="email"
                    value={editLead.email}
                    onChange={(field, value) => setEditLead({ ...editLead, [field]: value })}
                    error={errors.email}
                    required
                  />
                  <InputField
                    label="Phone"
                    field="phone"
                    value={editLead.phone}
                    onChange={(field, value) => setEditLead({ ...editLead, [field]: value })}
                    error={errors.phone}
                  />
                  <InputField
                    label="Job Title"
                    field="jobTitle"
                    value={editLead.jobTitle}
                    onChange={(field, value) => setEditLead({ ...editLead, [field]: value })}
                  />
                  <InputField
                    label="Company"
                    field="company"
                    value={editLead.company}
                    onChange={(field, value) => setEditLead({ ...editLead, [field]: value })}
                    error={errors.company}
                    required
                  />
                  <InputField
                    label="Pincode"
                    field="pincode"
                    value={editLead.pincode}
                    onChange={(field, value) => setEditLead({ ...editLead, [field]: value })}
                  />
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                      Company Address
                    </label>
                    <textarea
                      rows={2}
                      value={editLead.companyAddress || ""}
                      onChange={(e) =>
                        setEditLead({ ...editLead, companyAddress: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded-2xl px-4 py-3 text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    />
                  </div>
                  <SelectField
                    label="Source"
                    field="leadSource"
                    value={editLead.leadSource}
                    onChange={(field, value) => setEditLead({ ...editLead, [field]: value })}
                    options={leadSources}
                    error={errors.leadSource}
                    required
                  />
                  <SelectField
                    label="Status"
                    field="leadStatus"
                    value={editLead.leadStatus}
                    onChange={(field, value) => setEditLead({ ...editLead, [field]: value })}
                    options={stages}
                    error={errors.leadStatus}
                    required
                  />
                  <SelectField
                    label="Assigned To"
                    field="assignedTo"
                    value={editLead.assignedTo}
                    onChange={(field, value) => setEditLead({ ...editLead, [field]: value })}
                    options={teamMembers}
                    error={errors.assignedTo}
                    required
                  />
                  <SelectField
                    label="Type"
                    field="type"
                    value={editLead.type}
                    onChange={(field, value) => setEditLead({ ...editLead, [field]: value })}
                    options={leadTypes}
                    error={errors.type}
                    required
                  />
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={editLead.description || ""}
                      onChange={(e) =>
                        setEditLead({ ...editLead, description: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded-2xl px-4 py-3 text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    />
                  </div>
                </div>

                <div className="flex gap-4 pt-8">
                  <button
                    onClick={updateLead}
                    className="flex-1 bg-gradient-to-r from-purple-600 to-indigo-600 text-white py-4 rounded-2xl font-bold shadow-lg hover:shadow-xl transition-all"
                  >
                    Save Changes
                  </button>
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      setEditLead({ ...selectedLead });
                    }}
                    className="px-8 py-2 text-slate-500 font-bold hover:text-slate-800 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <style dangerouslySetInnerHTML={{
        __html: `
          @keyframes scaleIn { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
          .scale-in-center { animation: scaleIn 0.2s cubic-bezier(0.16, 1, 0.3, 1); }
          @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
          .animate-shake { animation: shake 0.4s ease-in-out; }
        `,
      }} />
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <h3 className="text-xs font-bold text-slate-600 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">
        {title}
      </h3>
      {children}
    </div>
  );
}

function InfoItem({ icon, label, value }) {
  return (
    <div>
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase mb-1.5">
        {icon}
        {label}
      </div>
      <p className="text-sm font-medium text-slate-900">{value || "—"}</p>
    </div>
  );
}

function TimelineItem({ icon, text, date }) {
  return (
    <div className="flex gap-4 items-start">
      <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 flex-shrink-0">
        {icon}
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium text-slate-800">{text}</p>
        <p className="text-xs text-slate-500 mt-0.5">
          {date ? new Date(date).toLocaleString('en-IN') : "—"}
        </p>
      </div>
    </div>
  );
}

function InputField({ label, field, value, onChange, error, required, type = "text" }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        {error && (
          <span className="text-xs font-bold text-red-500">{error}</span>
        )}
      </div>
      <input
        type={type}
        value={value || ""}
        onChange={(e) => onChange(field, e.target.value)}
        className={`w-full border rounded-lg px-4 py-2.5 text-sm transition-all outline-none ${
          error
            ? "border-red-400 focus:ring-2 focus:ring-red-500 focus:border-transparent"
            : "border-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
        }`}
      />
    </div>
  );
}

function SelectField({ label, field, value, onChange, options, error, required }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        {error && (
          <span className="text-xs font-bold text-red-500">{error}</span>
        )}
      </div>
      <select
        value={value || ""}
        onChange={(e) => onChange(field, e.target.value)}
        className={`w-full border rounded-lg px-4 py-2.5 text-sm transition-all outline-none ${
          error
            ? "border-red-400 focus:ring-2 focus:ring-red-500 focus:border-transparent"
            : "border-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
        }`}
      >
        <option value="">Select {label}</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}
