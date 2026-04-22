import { useEffect, useState, useMemo } from "react";
import Modal from "../components/shared/Modal";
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
    <Modal
      isOpen={true}
      onClose={() => setShowAddModal(false)}
      title="Create Lead Registry"
      subtitle="Operational Sales Pipeline"
      size="lg"
    >
      <div className={`p-8 space-y-8 ${shake ? "animate-shake" : ""}`}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <InputField label="Full Name" field="name" value={newLead.name} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} error={errors.name} required />
          <InputField label="Email Address" field="email" type="email" value={newLead.email} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} error={errors.email} required />
          <InputField label="Phone Number" field="phone" value={newLead.phone} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} error={errors.phone} />
          <InputField label="Job Title" field="jobTitle" value={newLead.jobTitle} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} />
          <InputField label="Company" field="company" value={newLead.company} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} error={errors.company} required />
          <InputField label="Pincode" field="pincode" value={newLead.pincode} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} />
          <div className="md:col-span-2">
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Company Address</label>
            <textarea rows={2} value={newLead.companyAddress || ""} onChange={(e) => setNewLead({ ...newLead, companyAddress: e.target.value })} className="w-full border border-slate-200 rounded-2xl px-5 py-4 text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-slate-50/30" />
          </div>
          <SelectField label="Lead Source" field="leadSource" value={newLead.leadSource} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} options={leadSources} error={errors.leadSource} required />
          <SelectField label="Lead Status" field="leadStatus" value={newLead.leadStatus} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} options={stages} error={errors.leadStatus} required />
          <SelectField label="Assigned To" field="assignedTo" value={newLead.assignedTo} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} options={teamMembers} error={errors.assignedTo} required />
          <SelectField label="Lead Type" field="type" value={newLead.type} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} options={leadTypes} error={errors.type} required />
          <div className="md:col-span-2">
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Description / Notes</label>
            <textarea rows={3} value={newLead.description || ""} onChange={(e) => setNewLead({ ...newLead, description: e.target.value })} className="w-full border border-slate-200 rounded-2xl px-5 py-4 text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-slate-50/30" />
          </div>
        </div>
        <div className="pt-8 border-t border-slate-100 flex justify-end gap-3">
          <button onClick={() => setShowAddModal(false)} className="px-6 py-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-50 transition-all">Cancel</button>
          <button onClick={addLead} className="px-8 py-3 bg-slate-900 text-white rounded-xl text-xs font-bold shadow-lg hover:bg-slate-800 transition-all">Create Lead</button>
        </div>
      </div>
    </Modal>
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
    <Modal
      isOpen={true}
      onClose={() => setSelectedLead(null)}
      title="Lead Identity Profile"
      subtitle={`Global Unique ID: ${selectedLead.id}`}
      size="xl"
      actions={
        <div className="flex gap-2">
          {!isEditing && (
            <>
              <button
                onClick={() => setIsEditing(true)}
                className="h-12 px-6 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-slate-200 hover:bg-slate-800 transition-all flex items-center gap-3"
              >
                <Pencil size={14} strokeWidth={3} /> Modify Registry
              </button>
              <button
                onClick={() => deleteLead(selectedLead.id)}
                className="w-12 h-12 flex items-center justify-center bg-white border border-slate-200 text-rose-500 rounded-2xl hover:bg-rose-500 hover:text-white transition-all shadow-sm"
              >
                <Trash2 size={16} />
              </button>
            </>
          )}
        </div>
      }
    >
      <div className={`p-8 ${shake ? "animate-shake" : ""}`}>
        {/* Navigation Matrix */}
        {!isEditing && (
          <div className="flex gap-8 border-b border-slate-100 mb-8 overflow-x-auto no-scrollbar">
            {["overview", "address", "timeline"].map((t) => (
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

        <div className="flex-1">
          {!isEditing ? (
            <div className="space-y-8">
              {tab === "overview" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm space-y-6">
                    <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                       <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>
                       Primary Contact
                    </h3>
                    <div className="grid grid-cols-1 gap-6">
                      <InfoItem icon={<Mail size={16} />} label="Email Registry" value={selectedLead.email} />
                      <InfoItem icon={<Phone size={16} />} label="Voice Channel" value={selectedLead.phone} />
                      <InfoItem icon={<Briefcase size={16} />} label="Professional Role" value={selectedLead.jobTitle} />
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm space-y-6">
                    <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                       <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>
                       Pipeline Logic
                    </h3>
                    <div className="grid grid-cols-1 gap-6">
                      <InfoItem icon={<Tag size={16} />} label="Origin Source" value={selectedLead.leadSource} />
                      <InfoItem icon={<User size={16} />} label="Custodian" value={selectedLead.assignedTo} />
                      <InfoItem icon={<Target size={16} />} label="Classification" value={selectedLead.type} />
                    </div>
                  </div>
                  <div className="md:col-span-2 bg-indigo-50/30 border border-indigo-100 rounded-3xl p-8">
                    <h3 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-4">Strategic Notes</h3>
                    <p className="text-sm text-slate-600 italic leading-relaxed">{selectedLead.description || "No qualitative data provided."}</p>
                  </div>
                </div>
              )}

              {tab === "address" && (
                <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm max-w-2xl mx-auto">
                    <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6 border-b border-slate-100 pb-4">Physical Residency</h3>
                    <div className="space-y-6">
                      <InfoItem icon={<Building2 size={16} />} label="Company HQ" value={selectedLead.companyAddress} />
                      <InfoItem icon={<Tag size={16} />} label="Pincode / Routing" value={selectedLead.pincode} />
                    </div>
                </div>
              )}

              {tab === "timeline" && (
                <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm max-w-2xl mx-auto">
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6 border-b border-slate-100 pb-4">Activity Stream</h3>
                  <div className="space-y-8">
                    <TimelineItem icon={<Plus size={16} />} text="Registry Entry Initialized" date={selectedLead.createdAt} />
                    {selectedLead.updatedAt && (
                      <TimelineItem icon={<Pencil size={16} />} text="Registry Parameters Modified" date={selectedLead.updatedAt} />
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <InputField label="Full Name" field="name" value={editLead.name} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} error={errors.name} required />
                  <InputField label="Email Address" field="email" type="email" value={editLead.email} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} error={errors.email} required />
                  <InputField label="Phone String" field="phone" value={editLead.phone} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} error={errors.phone} />
                  <InputField label="Professional Role" field="jobTitle" value={editLead.jobTitle} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} />
                  <InputField label="Corporate Entity" field="company" value={editLead.company} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} error={errors.company} required />
                  <InputField label="Routing Pincode" field="pincode" value={editLead.pincode} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} />
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Address Topology</label>
                    <textarea rows={2} value={editLead.companyAddress || ""} onChange={(e) => setEditLead({ ...editLead, companyAddress: e.target.value })} className="w-full border border-slate-200 rounded-2xl px-5 py-4 text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-slate-50/30" />
                  </div>
                  <SelectField label="Origin Source" field="leadSource" value={editLead.leadSource} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} options={leadSources} error={errors.leadSource} required />
                  <SelectField label="Pipeline Status" field="leadStatus" value={editLead.leadStatus} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} options={stages} error={errors.leadStatus} required />
                  <SelectField label="Custodian" field="assignedTo" value={editLead.assignedTo} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} options={teamMembers} error={errors.assignedTo} required />
                  <SelectField label="Logic Class" field="type" value={editLead.type} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} options={leadTypes} error={errors.type} required />
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Qualitative Assessment</label>
                    <textarea rows={3} value={editLead.description || ""} onChange={(e) => setEditLead({ ...editLead, description: e.target.value })} className="w-full border border-slate-200 rounded-2xl px-5 py-4 text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-slate-50/30" />
                  </div>
                </div>
            </div>
          )}
        </div>

        {isEditing && (
          <div className="pt-8 border-t border-slate-100 flex justify-end gap-3 mt-8">
            <button onClick={() => { setIsEditing(false); setEditLead({ ...selectedLead }); }} className="px-6 py-4 border border-slate-200 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:bg-slate-50 transition-all">Discard Changes</button>
            <button onClick={updateLead} className="px-10 py-4 bg-indigo-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-2xl shadow-indigo-100 hover:bg-indigo-700 transition-all">Commit Registry</button>
          </div>
        )}
      </div>
    </Modal>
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
