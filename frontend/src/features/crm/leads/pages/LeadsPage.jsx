import { useEffect, useState, useMemo, useCallback } from "react";
import Modal from "@/shared/ui/overlay/Modal.jsx";
import SimpleStatCard from "@/shared/ui/cards/SimpleStatCard.jsx";
import api from "@/shared/api/httpClient.js";
import { confirmAction, showError } from "@/shared/lib/errors.js";
import { GridTableContainer, GridTableHeader, GridTableTh, GridTableTbody, GridTableTr, GridTableTd } from "@/shared/design/EnterpriseGrid.jsx";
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
  Megaphone,
} from "lucide-react";

const API_URL = "/api/leads";
const ITEMS_PER_PAGE = 10;

export default function LeadsPage() {
  const [leads, setLeads] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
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
    campaignId: "",
    leadStatus: "New",
    assignedTo: "",
    description: "",
  });

  const leadSources = ["Website", "LinkedIn", "Referral", "Cold Call", "Event", "Partner"];
  const stages = ["New", "Contacted", "Qualified", "Negotiation", "Won", "Lost"];
  const [teamMembers, setTeamMembers] = useState(["Krish", "Rahul", "Priya", "Amit", "Sneha"]);

  async function fetchLeads() {
    try {
      const res = await api.get(API_URL);
      setLeads(res.data);
    } catch (err) {
      console.error("Fetch Error:", err);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    (async () => {
      try {
        const [leadsRes, campaignsRes, picklistsRes] = await Promise.all([
          api.get(API_URL, { signal: controller.signal }),
          api.get("/api/campaigns", { signal: controller.signal }),
          api.get("/config/crm-picklists", { signal: controller.signal })
        ]);
        if (active) {
          setLeads(leadsRes.data || []);
          setCampaigns(campaignsRes.data || []);
          if (picklistsRes.data?.campaignOwners) {
            const owners = picklistsRes.data.campaignOwners
              .filter(o => o.is_active !== false)
              .map(o => o.value);
            if (owners.length > 0) {
              setTeamMembers(owners);
            }
          }
        }
      } catch (err) {
        if (err.name !== 'CanceledError') {
          console.error("Fetch Error:", err);
        }
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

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
      await api.post(API_URL, newLead);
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
        campaignId: "",
        leadStatus: "New",
        assignedTo: "",
        description: "",
      });
    } catch (e) {
      console.error(e);
      showError(e, "Error creating lead");
    }
  };

  const updateLead = async () => {
    if (!validateLead(editLead)) {
      setShake(true);
      setTimeout(() => setShake(false), 400);
      return;
    }

    try {
      const campaignObj = campaigns.find(c => String(c.id) === String(editLead.campaignId));
      const campaignName = campaignObj ? campaignObj.name : null;
      const updated = { ...editLead, campaignName, updatedAt: new Date().toISOString() };
      await api.put(`${API_URL}/${editLead.id}`, updated);
      setSelectedLead(updated);
      setIsEditing(false);
      fetchLeads();
    } catch (e) {
      console.error(e);
      showError(e, "Error updating lead");
    }
  };

  const deleteLead = async (id, permanent = false) => {
    const msg = permanent
      ? "Permanently delete this lead? This action is irreversible!"
      : "Archive this lead? You can still view it in the list.";
    if (!(await confirmAction(msg))) return;

    try {
      await api.delete(`${API_URL}/${id}${permanent ? "?permanent=true" : ""}`);
      fetchLeads();
      if (selectedLead?.id === id) setSelectedLead(null);
    } catch (e) {
      console.error(e);
      showError(e, "Error deleting lead");
    }
  };

  /* ================= UI HELPERS ================= */
  const getStatusIcon = (status) => {
    const icons = {
      New: <AlertCircle size={11} className="text-blue-600" />,
      Contacted: <Clock size={11} className="text-amber-600" />,
      Qualified: <CheckCircle2 size={11} className="text-emerald-600" />,
      Negotiation: <Target size={11} className="text-purple-600" />,
      Won: <CheckCircle2 size={11} className="text-emerald-600" />,
      Lost: <XCircle size={11} className="text-red-600" />,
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

  return (
    <div className="h-full bg-slate-50 p-4 flex flex-col">
      <div className="max-w-7xl mx-auto w-full flex-1 flex flex-col min-h-0">

        {/* ================= HEADER ================= */}
        <div className="shrink-0 mb-8">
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
              className="btn-primary inline-flex items-center gap-2"
            >
              <Plus size={15} />
              Add Lead
            </button>
          </div>

          {/* ================= ANALYTICS CARDS ================= */}
          <div className="shrink-0 grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <SimpleStatCard
              icon={<Users className="text-purple-600" />}
              label="Total Leads"
              value={analytics.total}
              subValue={`${analytics.recentLeads} this week`}
              color="purple"
            />
            <SimpleStatCard
              icon={<AlertCircle className="text-blue-600" />}
              label="New Leads"
              value={analytics.newLeads}
              subValue="Awaiting contact"
              color="blue"
            />
            <SimpleStatCard
              icon={<Target className="text-emerald-600" />}
              label="Qualified"
              value={analytics.qualified}
              subValue="Ready to convert"
              color="emerald"
            />
            <SimpleStatCard
              icon={<TrendingUp className="text-indigo-600" />}
              label="Conversion Rate"
              value={`${analytics.conversionRate.toFixed(1)}%`}
              subValue={`${analytics.won} won / ${analytics.lost} lost`}
              color="indigo"
            />
          </div>

          {/* ================= FILTERS & CONTROLS ================= */}
          <div className="shrink-0 bg-white rounded-xl shadow-sm border border-slate-200 p-4 mb-6">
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
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col bg-white rounded-xl border border-slate-200">
          <GridTableContainer className="border-0">
          <GridTableHeader>
            <GridTableTh>Lead Info</GridTableTh>
            <GridTableTh>Company</GridTableTh>
            <GridTableTh>Contact</GridTableTh>
            <GridTableTh>Source</GridTableTh>
            <GridTableTh>Status</GridTableTh>
            <GridTableTh className="text-right">Assigned To</GridTableTh>
          </GridTableHeader>
          <GridTableTbody>
            {paginatedLeads.length === 0 ? (
              <tr>
                <td colSpan="6" className="px-6 py-12 text-center text-slate-500">
                  {search || statusFilter !== "All" || sourceFilter !== "All"
                    ? "No leads found matching your filters"
                    : "No leads yet. Add your first lead to get started."}
                </td>
              </tr>
            ) : (
              paginatedLeads.map((lead) => (
                <GridTableTr
                  key={lead.id}
                  isActive={lead.is_active}
                  onClick={() => {
                    if (!lead.is_active) return;
                    setSelectedLead(lead);
                    setEditLead({ ...lead });
                    setIsEditing(false);
                  }}
                >
                  <GridTableTd>
                    <div className="flex items-center gap-1.5 truncate">
                      <div className="w-4 h-4 rounded-full bg-violet-500 flex items-center justify-center text-white text-[8px] font-bold shrink-0">
                        {lead.name?.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-semibold text-slate-900 truncate" title={lead.name}>
                        {lead.name}
                      </span>
                      {lead.jobTitle && (
                        <span className="text-[10px] text-slate-500 truncate" title={lead.jobTitle}>
                          ({lead.jobTitle})
                        </span>
                      )}
                    </div>
                  </GridTableTd>
                  <GridTableTd>
                    <div className="flex items-center gap-1 truncate text-slate-700 font-medium">
                      <Building2 size={12} className="text-slate-400 shrink-0" />
                      <span className="truncate">{lead.company || "—"}</span>
                    </div>
                  </GridTableTd>
                  <GridTableTd>
                    <div className="flex items-center gap-2 truncate">
                      {lead.email && (
                        <div className="flex items-center gap-1 text-[10px] text-slate-600 truncate">
                          <Mail size={11} className="text-slate-400 shrink-0" />
                          <span className="truncate">{lead.email}</span>
                        </div>
                      )}
                      {lead.email && lead.phone && (
                        <span className="text-slate-300">•</span>
                      )}
                      {lead.phone && (
                        <div className="flex items-center gap-1 text-[10px] text-slate-600 shrink-0">
                          <Phone size={11} className="text-slate-400 shrink-0" />
                          <span>{lead.phone}</span>
                        </div>
                      )}
                    </div>
                  </GridTableTd>
                  <GridTableTd>
                    <span className="inline-flex px-1.5 py-0.25 text-[10px] font-semibold rounded border border-slate-200 bg-slate-50 text-slate-700">
                      {lead.leadSource || "—"}
                    </span>
                  </GridTableTd>
                  <GridTableTd>
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.25 text-[10px] font-semibold rounded border ${getStatusColor(lead.leadStatus)}`}>
                      {getStatusIcon(lead.leadStatus)}
                      <span>{lead.leadStatus}</span>
                    </span>
                  </GridTableTd>
                  <GridTableTd className="text-right">
                    <div className="flex items-center justify-end gap-1 text-slate-700 font-medium">
                      <User size={12} className="text-slate-400 shrink-0" />
                      <span>{lead.assignedTo || "Unassigned"}</span>
                    </div>
                  </GridTableTd>
                </GridTableTr>
              ))
            )}
          </GridTableTbody>
        </GridTableContainer>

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
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${currentPage === i + 1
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
      </div>

      {/* ================= ADD LEAD MODAL ================= */}
      {showAddModal && (
        <AddLeadModal
          newLead={newLead}
          setNewLead={setNewLead}
          campaigns={campaigns}
          addLead={addLead}
          setShowAddModal={setShowAddModal}
          errors={errors}
          shake={shake}
          leadSources={leadSources}
          stages={stages}
          teamMembers={teamMembers}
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
          campaigns={campaigns}
          getStatusColor={getStatusColor}
          getStatusIcon={getStatusIcon}
        />
      )}
    </div>
  );
}

/* ================= REUSABLE COMPONENTS ================= */

function AddLeadModal({
  newLead,
  setNewLead,
  campaigns,
  addLead,
  setShowAddModal,
  errors,
  shake,
  leadSources,
  stages,
  teamMembers,
}) {
  return (
    <Modal
      isOpen={true}
      onClose={() => setShowAddModal(false)}
      title="Create Lead"
      subtitle="Operational Sales Pipeline"
      size="xl"
      contentPaddingClass="p-0"
      contentClassName="bg-slate-50/70"
    >
      <div className={`p-8 max-w-4xl mx-auto ${shake ? "animate-shake" : ""}`}>
        <div className="bg-white border border-slate-200/80 rounded-xl p-8 shadow-sm space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <InputField label="Full Name" field="name" value={newLead.name} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} error={errors.name} required />
            <InputField label="Email Address" field="email" type="email" value={newLead.email} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} error={errors.email} required />
            <InputField label="Phone Number" field="phone" value={newLead.phone} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} error={errors.phone} />
            <InputField label="Job Title" field="jobTitle" value={newLead.jobTitle} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} />
            <InputField label="Company" field="company" value={newLead.company} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} error={errors.company} required />
            <InputField label="Pincode" field="pincode" value={newLead.pincode} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} />
            <div className="md:col-span-2">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Company Address</label>
              <textarea rows={2} value={newLead.companyAddress || ""} onChange={(e) => setNewLead({ ...newLead, companyAddress: e.target.value })} className="w-full border border-slate-200 rounded-lg px-5 py-4 text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-slate-50/30" />
            </div>
            <SelectField label="Lead Source" field="leadSource" value={newLead.leadSource} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} options={leadSources} error={errors.leadSource} required />
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Campaign
              </label>
              <select
                value={newLead.campaignId || ""}
                onChange={(e) => setNewLead({ ...newLead, campaignId: e.target.value })}
                className="w-full border rounded-lg px-4 py-2.5 text-sm transition-all outline-none border-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white shadow-sm"
              >
                <option value="">No Campaign</option>
                {(campaigns || []).filter(c => c.is_active !== false).map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <SelectField label="Lead Status" field="leadStatus" value={newLead.leadStatus} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} options={stages} error={errors.leadStatus} required />
            <SelectField label="Assigned To" field="assignedTo" value={newLead.assignedTo} onChange={(f, v) => setNewLead({ ...newLead, [f]: v })} options={teamMembers} error={errors.assignedTo} required />
            <div className="md:col-span-2">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Description / Notes</label>
              <textarea rows={3} value={newLead.description || ""} onChange={(e) => setNewLead({ ...newLead, description: e.target.value })} className="w-full border border-slate-200 rounded-lg px-5 py-4 text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-slate-50/30" />
            </div>
          </div>
          
          <div className="pt-8 border-t border-slate-100 flex justify-end gap-3 mt-8">
            <button onClick={() => setShowAddModal(false)} className="px-6 h-12 border border-slate-200 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:bg-slate-50 transition-all">Cancel</button>
            <button onClick={addLead} className="px-8 h-12 bg-indigo-600 text-white rounded-lg text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all">Create Lead</button>
          </div>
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
  campaigns,
  getStatusColor,
  getStatusIcon,
}) {
  const [followUps, setFollowUps] = useState([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newFollowUp, setNewFollowUp] = useState({
    activityType: "Call",
    notes: "",
    followUpDate: new Date().toISOString().slice(0, 16),
    nextFollowUpDate: ""
  });

  const fetchFollowUps = useCallback(async () => {
    if (!selectedLead?.id) return;
    setLoading(true);
    try {
      const res = await api.get(`/api/leads/${selectedLead.id}/followups`);
      setFollowUps(res.data || []);
    } catch (e) {
      console.error(e);
      showError(e, "Failed to load follow-up activities");
    } finally {
      setLoading(false);
    }
  }, [selectedLead?.id]);

  useEffect(() => {
    if (selectedLead?.id) {
      fetchFollowUps();
    }
  }, [selectedLead?.id, fetchFollowUps]);

  const handleAddFollowUp = async (e) => {
    e.preventDefault();
    if (!newFollowUp.notes?.trim()) return;
    setAdding(true);
    try {
      await api.post(`/api/leads/${selectedLead.id}/followups`, {
        activityType: newFollowUp.activityType,
        notes: newFollowUp.notes,
        followUpDate: newFollowUp.followUpDate ? new Date(newFollowUp.followUpDate).toISOString() : null,
        nextFollowUpDate: newFollowUp.nextFollowUpDate ? new Date(newFollowUp.nextFollowUpDate).toISOString() : null
      });
      setNewFollowUp({
        activityType: "Call",
        notes: "",
        followUpDate: new Date().toISOString().slice(0, 16),
        nextFollowUpDate: ""
      });
      fetchFollowUps();
    } catch (err) {
      console.error(err);
      showError(err, "Failed to record follow-up activity");
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteFollowUp = async (fuId) => {
    if (!window.confirm("Are you sure you want to delete this follow-up record?")) return;
    try {
      await api.delete(`/api/leads/followups/${fuId}`);
      fetchFollowUps();
    } catch (err) {
      console.error(err);
      showError(err, "Failed to delete follow-up activity");
    }
  };

  if (!selectedLead) return null;

  return (
    <Modal
      isOpen={true}
      onClose={() => setSelectedLead(null)}
      title={isEditing ? "Modify Lead Record" : selectedLead.name}
      subtitle={isEditing ? `Operational ID: ${selectedLead.id}` : selectedLead.jobTitle ? `${selectedLead.jobTitle} at ${selectedLead.company}` : `Lead at ${selectedLead.company || "Direct Client"}`}
      size="xl"
      contentPaddingClass="p-0"
      contentClassName="bg-slate-50/70"
      actions={
        <div className="flex gap-2">
          {!isEditing && (
            <>
              <button
                onClick={() => setIsEditing(true)}
                className="h-10 px-5 bg-slate-900 text-white rounded-lg text-[10px] font-bold uppercase tracking-[0.2em] shadow-sm hover:bg-slate-800 transition-all flex items-center gap-2"
              >
                <Pencil size={12} strokeWidth={2.5} /> Edit
              </button>
              <button
                onClick={() => deleteLead(selectedLead.id)}
                className="h-10 px-5 bg-white border border-red-100 text-red-500 rounded-lg text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-red-50 transition-all flex items-center gap-2 shadow-sm"
              >
                <Trash2 size={12} strokeWidth={2.5} /> Delete Lead
              </button>
            </>
          )}
        </div>
      }
    >
      <div className={`min-h-0 flex-1 ${shake ? "animate-shake" : ""}`}>
        {isEditing ? (
          <div className="p-8 max-w-4xl mx-auto">
            <div className="bg-white border border-slate-200/80 rounded-xl p-8 shadow-sm space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InputField label="Full Name" field="name" value={editLead.name} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} error={errors.name} required />
                <InputField label="Email Address" field="email" type="email" value={editLead.email} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} error={errors.email} required />
                <InputField label="Phone" field="phone" value={editLead.phone} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} error={errors.phone} />
                <InputField label="Job Title" field="jobTitle" value={editLead.jobTitle} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} />
                <InputField label="Corporate Entity" field="company" value={editLead.company} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} error={errors.company} required />
                <InputField label="Routing Pincode" field="pincode" value={editLead.pincode} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} />
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Address Topology</label>
                  <textarea rows={2} value={editLead.companyAddress || ""} onChange={(e) => setEditLead({ ...editLead, companyAddress: e.target.value })} className="w-full border border-slate-200 rounded-lg px-5 py-4 text-sm transition-all focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none bg-slate-50/30" />
                </div>
                <SelectField label="Origin Source" field="leadSource" value={editLead.leadSource} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} options={leadSources} error={errors.leadSource} required />
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Associated Campaign
                  </label>
                  <select
                    value={editLead.campaignId || ""}
                    onChange={(e) => setEditLead({ ...editLead, campaignId: e.target.value })}
                    className="w-full border rounded-lg px-4 py-2.5 text-sm transition-all outline-none border-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white shadow-sm"
                  >
                    <option value="">No Campaign</option>
                    {(campaigns || []).filter(c => c.is_active !== false).map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <SelectField label="Status" field="leadStatus" value={editLead.leadStatus} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} options={stages} error={errors.leadStatus} required />
                <SelectField label="Custodian" field="assignedTo" value={editLead.assignedTo} onChange={(f, v) => setEditLead({ ...editLead, [f]: v })} options={teamMembers} error={errors.assignedTo} required />
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Qualitative Assessment</label>
                  <textarea rows={3} value={editLead.description || ""} onChange={(e) => setEditLead({ ...editLead, description: e.target.value })} className="w-full border border-slate-200 rounded-lg px-5 py-4 text-sm transition-all focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none bg-slate-50/30" />
                </div>
              </div>
              
              <div className="pt-8 border-t border-slate-100 flex justify-end gap-3 mt-8">
                <button onClick={() => { setIsEditing(false); setEditLead({ ...selectedLead }); }} className="px-6 h-12 border border-slate-200 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:bg-slate-50 transition-all">Discard Changes</button>
                <button onClick={updateLead} className="px-8 h-12 bg-indigo-600 text-white rounded-lg text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all">Commit</button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 max-w-6xl mx-auto">
            <div className="flex flex-col lg:flex-row gap-8 items-stretch">
              {/* Left Side: Tab Content */}
              <div className="flex-1 space-y-6">
                {/* Tab Header Navigation */}
                <div className="flex border-b border-slate-200 mb-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("overview")}
                    className={`pb-3 px-4 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                      activeTab === "overview"
                        ? "border-indigo-600 text-indigo-600 font-black"
                        : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    Overview
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("followup")}
                    className={`pb-3 px-4 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 ${
                      activeTab === "followup"
                        ? "border-indigo-600 text-indigo-600 font-black"
                        : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    Follow-up Log & Activities
                    {followUps.length > 0 && (
                      <span className="bg-slate-100 text-slate-600 rounded-full px-1.5 py-0.25 text-[10px] font-bold">
                        {followUps.length}
                      </span>
                    )}
                  </button>
                </div>

                {activeTab === "overview" ? (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Primary Contact */}
                      <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-5">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                          <span className="w-1.5 h-3 bg-indigo-600 rounded-full"></span>
                          Contact Identity
                        </p>
                        <div className="space-y-4">
                          <InfoItem icon={<Mail size={14} className="text-slate-400" />} label="Email Address" value={selectedLead.email} />
                          <InfoItem icon={<Phone size={14} className="text-slate-400" />} label="Phone Number" value={selectedLead.phone} />
                          <InfoItem icon={<Briefcase size={14} className="text-slate-400" />} label="Job Title" value={selectedLead.jobTitle} />
                        </div>
                      </div>

                      {/* Corporate Address */}
                      <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-5">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                          <span className="w-1.5 h-3 bg-slate-400 rounded-full"></span>
                          Corporate HQ
                        </p>
                        <div className="space-y-4">
                          <InfoItem icon={<Building2 size={14} className="text-slate-400" />} label="HQ Address" value={selectedLead.companyAddress} />
                          <InfoItem icon={<Tag size={14} className="text-slate-400" />} label="Pincode / Zip Code" value={selectedLead.pincode} />
                        </div>
                      </div>
                    </div>

                    {/* Strategic Notes */}
                    <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <span className="w-1.5 h-3 bg-slate-400 rounded-full"></span>
                        Assessment / Strategic Notes
                      </p>
                      <div className="relative bg-slate-50 border-l-4 border-slate-300 rounded-r-lg p-4">
                        <p className="text-slate-700 italic leading-relaxed text-sm whitespace-pre-wrap">
                          {selectedLead.description || "No qualitative assessment data has been recorded for this lead profile."}
                        </p>
                      </div>
                    </div>

                    {/* Lifecycle Timeline */}
                    <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-4">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                        <span className="w-1.5 h-3 bg-purple-600 rounded-full"></span>
                        Lifecycle Timeline
                      </p>
                      <div className="relative border-l border-slate-200 pl-6 space-y-4 ml-2">
                        <div className="relative">
                          <span className="absolute -left-[30px] top-0.5 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-full p-1 shadow-sm">
                            <Plus size={10} strokeWidth={2.5} />
                          </span>
                          <p className="text-xs font-bold text-slate-800">Lead Created</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            {selectedLead.createdAt ? new Date(selectedLead.createdAt).toLocaleString('en-IN') : "—"}
                          </p>
                        </div>
                        {selectedLead.updatedAt && (
                          <div className="relative">
                            <span className="absolute -left-[30px] top-0.5 bg-amber-50 border border-amber-200 text-amber-600 rounded-full p-1 shadow-sm">
                              <Pencil size={10} strokeWidth={2.5} />
                            </span>
                            <p className="text-xs font-bold text-slate-800">Lead Profile Updated</p>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              {new Date(selectedLead.updatedAt).toLocaleString('en-IN')}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Follow-up Section */}
                    <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-6">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                        <span className="w-1.5 h-3 bg-violet-600 rounded-full"></span>
                        Follow-up Log & Activities
                      </p>
                      
                      {/* Add Follow-Up Form */}
                      <form onSubmit={handleAddFollowUp} className="bg-slate-50/50 border border-slate-100 rounded-xl p-4 space-y-4">
                        <p className="text-xs font-bold text-slate-700">Record New Activity</p>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Activity Type</label>
                            <select
                              value={newFollowUp.activityType}
                              onChange={(e) => setNewFollowUp({ ...newFollowUp, activityType: e.target.value })}
                              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs outline-none bg-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                            >
                              <option value="Call">Call</option>
                              <option value="Email">Email</option>
                              <option value="Meeting">Meeting</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Activity Date</label>
                            <input
                              type="datetime-local"
                              value={newFollowUp.followUpDate}
                              onChange={(e) => setNewFollowUp({ ...newFollowUp, followUpDate: e.target.value })}
                              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs outline-none bg-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                            />
                          </div>
                          <div className="bg-purple-50/50 p-2 rounded-lg border border-purple-100">
                            <label className="flex items-center gap-1.5 text-[10px] font-black text-purple-600 uppercase tracking-widest mb-1.5">
                              <Calendar size={12} /> Set Next Task Reminder
                            </label>
                            <input
                              type="datetime-local"
                              value={newFollowUp.nextFollowUpDate}
                              onChange={(e) => setNewFollowUp({ ...newFollowUp, nextFollowUpDate: e.target.value })}
                              className="w-full border border-purple-200 rounded-lg px-3 py-2 text-xs outline-none bg-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all shadow-sm"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Conversation Notes / Summary</label>
                          <textarea
                            rows={2}
                            value={newFollowUp.notes}
                            onChange={(e) => setNewFollowUp({ ...newFollowUp, notes: e.target.value })}
                            placeholder="Write a brief summary of the conversation..."
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs outline-none bg-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                            required
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={adding || !newFollowUp.notes?.trim()}
                            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-50"
                          >
                            {adding ? "Recording..." : "Record Activity"}
                          </button>
                        </div>
                      </form>

                      {/* Follow-up Timeline */}
                      <div className="space-y-4">
                        <p className="text-xs font-bold text-slate-700">Follow-up History</p>
                        {loading ? (
                          <p className="text-xs text-slate-500 italic">Loading activities...</p>
                        ) : followUps.length === 0 ? (
                          <p className="text-xs text-slate-500 italic bg-slate-50 border border-dashed border-slate-200 rounded-xl p-4 text-center">No follow-up activities recorded yet.</p>
                        ) : (
                          <div className="max-h-[360px] overflow-y-auto pr-2 custom-scrollbar">
                            <div className="relative border-l border-slate-200 pl-6 space-y-6 ml-3.5 mr-1 py-1">
                              {followUps.map((fu) => {
                                let activityIcon = <FileText size={12} />;
                                let iconBg = "bg-slate-100 text-slate-600 border-slate-200";
                                if (fu.activityType === "Call") {
                                  activityIcon = <Phone size={12} />;
                                  iconBg = "bg-blue-50 text-blue-600 border-blue-200";
                                } else if (fu.activityType === "Email") {
                                  activityIcon = <Mail size={12} />;
                                  iconBg = "bg-amber-50 text-amber-600 border-amber-200";
                                } else if (fu.activityType === "Meeting") {
                                  activityIcon = <Calendar size={12} />;
                                  iconBg = "bg-emerald-50 text-emerald-600 border-emerald-200";
                                }

                                return (
                                  <div key={fu.id} className="relative group">
                                    {/* Connector line dot */}
                                    <span className={`absolute -left-[32px] top-0.5 border rounded-full p-1.5 shadow-sm ${iconBg}`}>
                                      {activityIcon}
                                    </span>
                                    <div className="flex justify-between items-start">
                                      <div>
                                        <span className="text-xs font-bold text-slate-800">{fu.activityType}</span>
                                        <span className="text-[10px] text-slate-400 ml-2">
                                          {fu.followUpDate ? new Date(fu.followUpDate).toLocaleString('en-IN') : "—"}
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteFollowUp(fu.id)}
                                        className="text-slate-400 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                    <p className="text-xs text-slate-600 mt-1 whitespace-pre-wrap bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                                      {fu.notes}
                                    </p>
                                    {fu.nextFollowUpDate && (
                                      <p className="text-[10px] font-semibold text-purple-600 mt-1 flex items-center gap-1">
                                        <Calendar size={10} /> Next Action: {new Date(fu.nextFollowUpDate).toLocaleString('en-IN')}
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Side: Quick Action Sidebar Card */}
              <div className="w-full lg:w-[320px] flex-shrink-0 space-y-6">
                {/* High Contrast Profile Card */}
                <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-xl shadow-slate-900/10 space-y-6">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <span className="w-1.5 h-3 bg-indigo-500 rounded-full"></span>
                    Account Owner Info
                  </p>
                  
                  <div className="space-y-5">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-indigo-600 flex items-center justify-center text-white text-lg font-bold shadow-md shadow-indigo-500/10 shrink-0">
                        {selectedLead.name?.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{selectedLead.name}</p>
                        <p className="text-xs text-slate-400 truncate">{selectedLead.company || "Direct Client"}</p>
                      </div>
                    </div>

                    <div className="border-t border-slate-800 pt-4 space-y-2.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400">Status Stage</span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold rounded-full border ${getStatusColor(selectedLead.leadStatus)}`}>
                          {getStatusIcon(selectedLead.leadStatus)}
                          <span>{selectedLead.leadStatus}</span>
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs pt-1">
                        <span className="text-slate-400">Assigned To</span>
                        <span className="text-slate-200 font-bold">{selectedLead.assignedTo || "Unassigned"}</span>
                      </div>
                    </div>

                    {/* Contact Actions */}
                    <div className="pt-2 flex gap-2">
                      {selectedLead.email && (
                        <a
                          href={`mailto:${selectedLead.email}`}
                          className="flex-1 h-10 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all"
                        >
                          <Mail size={13} /> Email
                        </a>
                      )}
                      {selectedLead.phone && (
                        <a
                          href={`tel:${selectedLead.phone}`}
                          className="flex-1 h-10 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all shadow-md shadow-indigo-600/10"
                        >
                          <Phone size={13} /> Call
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Pipeline Context */}
                <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-5">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <span className="w-1.5 h-3 bg-emerald-600 rounded-full"></span>
                    Pipeline Context
                  </p>
                  <div className="space-y-4">
                    <InfoItem icon={<Tag size={14} className="text-slate-400" />} label="Origin Source" value={selectedLead.leadSource} />
                    <InfoItem icon={<User size={14} className="text-slate-400" />} label="Account Custodian" value={selectedLead.assignedTo} />
                    <InfoItem icon={<Megaphone size={14} className="text-slate-400" />} label="Associated Campaign" value={selectedLead.campaignName || "No Campaign Link"} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function InfoItem({ icon, label, value }) {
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
        className={`w-full border rounded-lg px-4 py-2.5 text-sm transition-all outline-none ${error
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
        className={`w-full border rounded-lg px-4 py-2.5 text-sm transition-all outline-none ${error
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
