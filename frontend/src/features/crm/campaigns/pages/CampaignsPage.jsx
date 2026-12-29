import { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import Modal from "@/shared/ui/overlay/Modal.jsx";
import CustomFieldsEditor from "@/shared/ui/forms/CustomFieldsEditor.jsx";
import RecordActivityTimeline from "@/shared/ui/forms/RecordActivityTimeline.jsx";
import SavedViewsControl from "@/shared/ui/layout/SavedViewsControl.jsx";
import FilterReset from "@/shared/ui/layout/FilterReset.jsx";
import CsvExportButton from "@/shared/ui/layout/CsvExportButton.jsx";
import CsvImportModal from "@/shared/ui/overlay/CsvImportModal.jsx";
import api from "@/shared/api/httpClient.js";
import { formatCurrency as formatCurrencyValue, formatDate as formatDateValue } from "@/shared/lib/formatters.js";
import { confirmAction, showError, showMessage } from "@/shared/lib/errors.js";
import SimpleStatCard from "@/shared/ui/cards/SimpleStatCard.jsx";
import { PageRoot, PageHeader, KpiStrip, FilterBar, TableShell, EmptyTableRow, PrimaryButton, SecondaryButton, inputCls, selectCls } from "@/shared/ui/layout/PageShell.jsx";
import { GridTableContainer, GridTableHeader, GridTableTh, GridTableTbody, GridTableTr, GridTableTd } from "@/shared/design/EnterpriseGrid.jsx";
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
  Info,
  Settings
} from "lucide-react";

const API = "/api/campaigns";
const PICKLIST_API = "/config/crm-picklists";

const activePicklistValues = (values = []) =>
  values.filter((item) => item.is_active !== false).map((item) => item.value);

const getStatusColor = (status) => {
  const colors = {
    Planned: "bg-amber-100 text-amber-700 border-amber-200",
    Active: "bg-emerald-100 text-emerald-700 border-emerald-200",
    Paused: "bg-orange-100 text-orange-700 border-orange-200",
    Completed: "bg-indigo-100 text-indigo-700 border-indigo-200",
  };
  return colors[status] || "bg-gray-100 text-gray-700";
};

export default function CampaignsPage() {
  const [searchParams] = useSearchParams();
  const [campaigns, setCampaigns] = useState([]);
  const [campaignPicklists, setCampaignPicklists] = useState({
    campaignOwners: [],
    campaignTypes: [],
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [managePicklistsOpen, setManagePicklistsOpen] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [campaignCustomFields, setCampaignCustomFields] = useState({});
  const [campaignCustomFieldsLoadFailed, setCampaignCustomFieldsLoadFailed] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [searchTerm, setSearchTerm] = useState(() => new URLSearchParams(window.location.search).get("search") || "");
  useEffect(() => { if (searchParams.has("search")) setSearchTerm(searchParams.get("search") || ""); }, [searchParams]);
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
      const res = await api.get(API);
      setCampaigns(res.data);
    } catch (error) {
      console.error("Error fetching campaigns:", error);
    }
  }

  async function fetchCampaignPicklists(options = {}) {
    try {
      const res = await api.get(PICKLIST_API, options);
      setCampaignPicklists({
        campaignOwners: res.data?.campaignOwners || [],
        campaignTypes: res.data?.campaignTypes || [],
      });
    } catch (error) {
      if (error.name !== 'CanceledError') {
        showError(error, "Error loading campaign picklists");
      }
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    (async () => {
      try {
        const [campaignsRes, picklistsRes] = await Promise.all([
          api.get(API, { signal: controller.signal }),
          api.get(PICKLIST_API, { signal: controller.signal }),
        ]);
        if (active) {
          setCampaigns(campaignsRes.data);
          setCampaignPicklists({
            campaignOwners: picklistsRes.data?.campaignOwners || [],
            campaignTypes: picklistsRes.data?.campaignTypes || [],
          });
        }
      } catch (error) {
        if (error.name !== 'CanceledError') {
          console.error("Error fetching campaigns:", error);
        }
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const campaignOwnerOptions = useMemo(
    () => {
      const configuredOwners = activePicklistValues(campaignPicklists.campaignOwners);
      const existingOwners = campaigns.map((campaign) => campaign.campaignOwner).filter(Boolean);
      return Array.from(new Set([...configuredOwners, ...existingOwners]));
    },
    [campaignPicklists.campaignOwners, campaigns]
  );

  const campaignTypeOptions = useMemo(() => {
    const configuredTypes = activePicklistValues(campaignPicklists.campaignTypes);
    const existingTypes = campaigns.map((campaign) => campaign.type).filter(Boolean);
    return Array.from(new Set([...configuredTypes, ...existingTypes]));
  }, [campaignPicklists.campaignTypes, campaigns]);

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
  const openModal = async (campaign = null) => {
    if (campaign) {
      setSelectedCampaign(campaign);
      setFormData({ ...campaign });
      setCampaignCustomFields({});
      setCampaignCustomFieldsLoadFailed(false);
      try {
        const response = await api.get(`/api/v1/custom-fields/entities/campaign/${campaign.id}/values`);
        setCampaignCustomFields(response.data?.values || {});
      } catch (error) {
        setCampaignCustomFieldsLoadFailed(true);
        showError(error, "Unable to load campaign custom fields");
      }
      setIsEditing(false);
    } else {
      setSelectedCampaign(null);
      setCampaignCustomFields({});
      setCampaignCustomFieldsLoadFailed(false);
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
    if (campaignCustomFieldsLoadFailed) {
      showMessage("Custom fields could not be loaded. Close and reopen this campaign before saving.");
      return;
    }
    if (!formData.name || !formData.campaignOwner || !formData.type) {
      showMessage("Please fill in required fields");
      return;
    }

    const payload = {
      ...formData,
      budgetedCost: Number(formData.budgetedCost || 0),
      actualCost: Number(formData.actualCost || 0),
      expectedRevenue: Number(formData.expectedRevenue || 0),
    };

    try {
      let campaignId = selectedCampaign?.id;
      if (selectedCampaign) {
        await api.put(`${API}/${selectedCampaign.id}`, payload);
      } else {
        const response = await api.post(API, payload);
        campaignId = response.data?.id;
      }
      if (campaignId) await api.put(`/api/v1/custom-fields/entities/campaign/${campaignId}/values`, { values: campaignCustomFields });
      fetchCampaigns();
      fetchCampaignPicklists();
      setModalOpen(false);
    } catch (error) {
      showError(error, "Error saving campaign");
    }
  };

  const deleteCampaign = async (id, permanent = false) => {
    const msg = permanent 
      ? "Permanently delete this campaign? This action is irreversible!"
      : "Archive this campaign? You can still view it in the list.";
    if (!(await confirmAction(msg))) return;

    try {
      const targetId = id || selectedCampaign?.id;
      await api.delete(`${API}/${targetId}${permanent ? "?permanent=true" : ""}`);
      fetchCampaigns();
      setModalOpen(false);
    } catch (error) {
      showError(error, "Error deleting campaign");
    }
  };

  const restoreCampaign = async (id) => {
    try {
      await api.patch(`${API}/${id}/restore`);
      fetchCampaigns();
      setModalOpen(false);
    } catch (error) {
      showError(error, "Error restoring campaign");
    }
  };

  /* ================= UI HELPERS ================= */

  const formatCurrency = (amount) =>
    formatCurrencyValue(amount, { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const formatDate = (dateString) => formatDateValue(dateString);

  const calculateROI = (campaign) => {
    const spent = campaign.actualCost || 0;
    const revenue = campaign.expectedRevenue || 0;
    if (spent === 0) return 0;
    return ((revenue - spent) / spent) * 100;
  };

  return (
    <PageRoot>
      <PageHeader
        section="Marketing"
        title="Campaigns"
        termKey="campaigns"
        subtitle={`${filteredCampaigns.length.toLocaleString()} records · track performance, budgets, and ROI`}
        actions={
          <>
            <SecondaryButton onClick={() => setImportOpen(true)}><FileText size={13} /> Import CSV</SecondaryButton>
            <SecondaryButton onClick={() => setManagePicklistsOpen(true)}>
              <Settings size={13} strokeWidth={2} /> Manage Dropdowns
            </SecondaryButton>
            <PrimaryButton onClick={() => openModal()}>
              <Plus size={13} strokeWidth={2.5} /> New Campaign
            </PrimaryButton>
          </>
        }
      />

      <KpiStrip>
        <SimpleStatCard icon={<Target />} label="Total Campaigns" value={analytics.total.toLocaleString()} subValue={`${analytics.active} active`} color="blue" />
        <SimpleStatCard icon={<DollarSign />} label="Total Budget" value={formatCurrency(analytics.totalBudget)} subValue={`${formatCurrency(analytics.totalSpent)} spent`} color="emerald" progress={analytics.utilizationRate} />
        <SimpleStatCard icon={<TrendingUp />} label="Expected Revenue" value={formatCurrency(analytics.totalRevenue)} subValue={`${analytics.roi.toFixed(1)}% ROI`} color="purple" />
        <SimpleStatCard icon={<BarChart3 />} label="Completed" value={analytics.completed.toLocaleString()} subValue={`${analytics.planned} planned`} color="orange" />
      </KpiStrip>

      <FilterBar>
        <FilterReset count={[Boolean(searchTerm), statusFilter !== "All", typeFilter !== "All"].filter(Boolean).length}
          onReset={() => { setSearchTerm(""); setStatusFilter("All"); setTypeFilter("All"); }} />
        <input type="text" placeholder="Search campaigns, owners, types…" value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={`${inputCls} flex-1 min-w-48`} />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectCls}>
          <option value="All">All Statuses</option>
          <option value="Planned">Planned</option>
          <option value="Active">Active</option>
          <option value="Paused">Paused</option>
          <option value="Completed">Completed</option>
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={selectCls}>
          <option value="All">All Types</option>
          {campaignTypeOptions.map((type) => <option key={type} value={type}>{type}</option>)}
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className={selectCls}>
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="budget-high">Highest Budget</option>
          <option value="budget-low">Lowest Budget</option>
          <option value="roi">Best ROI</option>
        </select>
        <SavedViewsControl
          moduleKey="campaigns"
          currentView={{ searchTerm, statusFilter, typeFilter, sortBy }}
          onApply={(view) => { setSearchTerm(view.searchTerm || ""); setStatusFilter(view.statusFilter || "All"); setTypeFilter(view.typeFilter || "All"); setSortBy(view.sortBy || "newest"); }}
        />
        <CsvExportButton filename="campaigns.csv" rows={filteredCampaigns} columns={[
          { key: "id", label: "ID" }, { key: "name", label: "Name" }, { key: "campaignOwner", label: "Owner" },
          { key: "type", label: "Type" }, { key: "status", label: "Status" }, { key: "startDate", label: "Start date" },
          { key: "endDate", label: "End date" }, { key: "budgetedCost", label: "Budget" }, { key: "actualCost", label: "Spent" },
          { key: "expectedRevenue", label: "Expected revenue" },
        ]} />
      </FilterBar>

      <CsvImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} entityType="campaign" title="Import campaigns" onComplete={fetchCampaigns}
        fields={[
          { key: "name", label: "Campaign name", required: true }, { key: "campaignOwner", label: "Owner", required: true, aliases: ["owner"] },
          { key: "type", label: "Type", required: true, aliases: ["campaign_type"] }, { key: "status", label: "Status" },
          { key: "startDate", label: "Start date", aliases: ["start_date"] }, { key: "endDate", label: "End date", aliases: ["end_date"] },
          { key: "budgetedCost", label: "Budget", aliases: ["budget", "budgeted_cost"] }, { key: "actualCost", label: "Spent", aliases: ["actual_cost"] },
          { key: "expectedRevenue", label: "Expected revenue", aliases: ["expected_revenue"] }, { key: "description", label: "Description" },
        ]} />
      <TableShell>
        <GridTableContainer tableId="campaigns" className="border-0 rounded-none">
          <GridTableHeader>
            <GridTableTh className="sticky left-0 z-(--z-sticky) bg-sunken">Campaign</GridTableTh>
            <GridTableTh>Owner</GridTableTh>
            <GridTableTh>Timeline</GridTableTh>
            <GridTableTh sortDirection={sortBy === "budget-high" ? "descending" : sortBy === "budget-low" ? "ascending" : undefined} onSort={() => setSortBy(sortBy === "budget-high" ? "budget-low" : "budget-high")} className="text-right">Budget</GridTableTh>
            <GridTableTh className="text-right">Revenue</GridTableTh>
            <GridTableTh className="text-right">ROI</GridTableTh>
            <GridTableTh>Status</GridTableTh>
            <GridTableTh className="text-right">Actions</GridTableTh>
          </GridTableHeader>
          <GridTableTbody>
            {filteredCampaigns.length === 0 ? (
              <EmptyTableRow
                colSpan={8}
                icon={Megaphone}
                kind={searchTerm || statusFilter !== "All" || typeFilter !== "All" ? "filtered" : "empty"}
                message={searchTerm || statusFilter !== "All" || typeFilter !== "All" ? "No campaigns found matching your filters" : "No campaigns yet. Create your first campaign to get started."}
              />
            ) : (
              filteredCampaigns.map((campaign) => {
                const roi = calculateROI(campaign);
                const budgetUtilization = campaign.budgetedCost > 0
                  ? (campaign.actualCost / campaign.budgetedCost) * 100
                  : 0;

                return (
                  <GridTableTr
                    key={campaign.id}
                    isActive={campaign.is_active}
                    onClick={() => {
                      if (!campaign.is_active) return;
                      openModal(campaign);
                    }}
                  >
                    <GridTableTd className="sticky left-0 bg-surface group-hover:bg-accent-soft/60">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="font-medium text-ink truncate" title={campaign.name}>
                          {campaign.name}
                        </span>
                        {campaign.type && (
                          <span className="text-[10px] text-slate-500 bg-slate-100 px-1 py-0.25 rounded shrink-0">
                            {campaign.type}
                          </span>
                        )}
                        {campaign.leads && campaign.leads.length > 0 && (
                          <span className="text-[10px] text-violet-700 bg-violet-50 border border-violet-100 px-1 py-0.25 rounded shrink-0">
                            {campaign.leads.length} lead{campaign.leads.length > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                    </GridTableTd>
                    <GridTableTd>
                      <div className="flex items-center gap-1.5 truncate">
                        <div className="w-5 h-5 rounded-full bg-indigo-500 flex items-center justify-center text-white text-[9px] font-semibold shrink-0">
                          {campaign.campaignOwner?.charAt(0).toUpperCase()}
                        </div>
                        <span className="truncate">{campaign.campaignOwner}</span>
                      </div>
                    </GridTableTd>
                    <GridTableTd>
                      <span className="whitespace-nowrap text-slate-500">
                        {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}
                      </span>
                    </GridTableTd>
                    <GridTableTd className="text-right tabular-nums">
                      <div className="flex flex-col items-end gap-0.5">
                        <div className="flex items-center gap-1">
                          {campaign.budgetedCost > 0 && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                budgetUtilization > 100
                                  ? "bg-danger"
                                  : budgetUtilization > 80
                                  ? "bg-warning"
                                  : "bg-success"
                              }`}
                              title={`Budget utilization: ${budgetUtilization.toFixed(1)}%`}
                            />
                          )}
                          <span className="font-medium text-ink">
                            {formatCurrency(campaign.budgetedCost)}
                          </span>
                        </div>
                        <span className="text-micro text-ink-muted">
                          {formatCurrency(campaign.actualCost)} spent
                        </span>
                      </div>
                    </GridTableTd>
                    <GridTableTd className="text-right tabular-nums">
                      <span className="font-medium text-success">
                        {formatCurrency(campaign.expectedRevenue)}
                      </span>
                    </GridTableTd>
                    <GridTableTd className="text-right tabular-nums">
                      <div className={`inline-flex items-center justify-end gap-1 font-semibold ${
                        roi >= 0 ? "text-success" : "text-danger"
                      }`}>
                        {roi >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                        <span>{roi.toFixed(1)}%</span>
                      </div>
                    </GridTableTd>
                    <GridTableTd>
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-label font-medium rounded-chip border ${getStatusColor(campaign.status)}`}>
                        <span className="size-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />
                        {campaign.status}
                      </span>
                    </GridTableTd>
                    <GridTableTd className="text-right">
                      <div className="flex justify-end gap-1">
                        {campaign.is_active ? (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); deleteCampaign(campaign.id); }}
                            className="p-1.5 text-ink-muted hover:text-danger hover:bg-danger-soft rounded-full transition-colors cursor-pointer"
                            title="Archive Campaign"
                            aria-label="Archive Campaign"
                          >
                            <Trash2 size={14} />
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); restoreCampaign(campaign.id); }}
                              className="p-1.5 text-ink-muted hover:text-success hover:bg-success-soft rounded-full transition-colors cursor-pointer"
                              title="Restore Campaign"
                              aria-label="Restore Campaign"
                            >
                              <RotateCcw size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); deleteCampaign(campaign.id, true); }}
                              className="p-1.5 text-ink-muted hover:text-danger hover:bg-danger-soft rounded-full transition-colors cursor-pointer"
                              title="Permanently Delete"
                              aria-label="Permanently Delete Campaign"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </GridTableTd>
                  </GridTableTr>
                );
              })
            )}
          </GridTableTbody>
        </GridTableContainer>
      </TableShell>

      {modalOpen && (
        <CampaignModal
          selectedCampaign={selectedCampaign}
          formData={formData}
          customFields={campaignCustomFields}
          setCustomFields={setCampaignCustomFields}
          customFieldsLoadFailed={campaignCustomFieldsLoadFailed}
          isEditing={isEditing}
          setIsEditing={setIsEditing}
          updateField={updateField}
          saveCampaign={saveCampaign}
          setModalOpen={setModalOpen}
          formatCurrency={formatCurrency}
          deleteCampaign={deleteCampaign}
          campaignOwnerOptions={campaignOwnerOptions}
          campaignTypeOptions={campaignTypeOptions}
          discardChanges={() => {
            if (selectedCampaign) {
              setFormData({ ...selectedCampaign });
            }
            setIsEditing(false);
          }}
        />
      )}

      <ManagePicklistsModal
        isOpen={managePicklistsOpen}
        onClose={() => setManagePicklistsOpen(false)}
        onRefresh={() => fetchCampaignPicklists()}
      />
    </PageRoot>
  );
}

function CampaignModal({
  selectedCampaign,
  formData,
  customFields,
  setCustomFields,
  customFieldsLoadFailed,
  isEditing,
  setIsEditing,
  updateField,
  saveCampaign,
  setModalOpen,
  formatCurrency,
  deleteCampaign,
  campaignOwnerOptions,
  campaignTypeOptions,
  discardChanges,
}) {
  return (
    <Modal
      isOpen={true}
      onClose={() => setModalOpen(false)}
      title={selectedCampaign ? (isEditing ? "Edit Strategy" : formData.name) : "Initiate Strategy"}
      subtitle={selectedCampaign ? `Operational ID: ${selectedCampaign.id}` : "Commercial Pipeline Entry"}
      size="xl"
      contentPaddingClass="p-0"
      contentClassName="bg-slate-50"
      actions={
        <div className="flex gap-2">
          {selectedCampaign && !isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="h-8 px-3.5 bg-slate-900 text-white hover:bg-slate-800 rounded text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Pencil size={12} /> Edit
            </button>
          )}
          {selectedCampaign && !isEditing && selectedCampaign.is_active && (
            <button
              onClick={() => deleteCampaign(selectedCampaign.id)}
              className="h-8 px-3.5 bg-white border border-red-200 text-red-600 hover:bg-red-50 rounded text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Trash2 size={12} /> Delete Campaign
            </button>
          )}
        </div>
      }
    >
      <div className="min-h-0 flex-1">
        {isEditing || !selectedCampaign ? (
          <div className="p-6 max-w-4xl mx-auto">
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <InputField label="Campaign Name" name="name" value={formData.name} onChange={updateField} required />
                <SelectField
                  label="Campaign Owner"
                  name="campaignOwner"
                  value={formData.campaignOwner}
                  onChange={updateField}
                  required
                  placeholder={campaignOwnerOptions.length ? "Select owner" : "No owners configured"}
                  options={campaignOwnerOptions.map((owner) => ({ value: owner, label: owner }))}
                />
                <SelectField
                  label="Campaign Type"
                  name="type"
                  value={formData.type}
                  onChange={updateField}
                  required
                  placeholder={campaignTypeOptions.length ? "Select type" : "No types configured"}
                  options={campaignTypeOptions.map((type) => ({ value: type, label: type }))}
                />
                <SelectField label="Status" name="status" value={formData.status} onChange={updateField} options={[
                  { value: "Planned", label: "Planned" }, { value: "Active", label: "Active" },
                  { value: "Paused", label: "Paused" }, { value: "Completed", label: "Completed" },
                ]} />
                <InputField label="Start Date" name="startDate" type="date" value={formData.startDate} onChange={updateField} />
                <InputField label="End Date" name="endDate" type="date" value={formData.endDate} onChange={updateField} />
                <InputField label="Budgeted Cost (₹)" name="budgetedCost" type="number" value={formData.budgetedCost} onChange={updateField} />
                <InputField label="Actual Cost (₹)" name="actualCost" type="number" value={formData.actualCost} onChange={updateField} />
                <InputField label="Expected Revenue (₹)" name="expectedRevenue" type="number" value={formData.expectedRevenue} onChange={updateField} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Description
                </label>
                <textarea
                  value={formData.description ?? ""}
                  onChange={(e) => updateField("description", e.target.value)}
                  rows={4}
                  className={`${inputCls} w-full min-h-[100px] py-2`}
                  placeholder="Campaign objectives..."
                />
              </div>

              <CustomFieldsEditor entityType="campaign" values={customFields} onChange={setCustomFields} />

              <div className="flex gap-3 pt-5 border-t border-slate-100 items-center justify-end">
                <button
                  onClick={() => {
                    if (!selectedCampaign) setModalOpen(false);
                    else discardChanges();
                  }}
                  className="h-9 px-4 border border-slate-200 rounded text-xs font-semibold text-slate-500 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Discard
                </button>
                <button
                  onClick={saveCampaign}
                  disabled={customFieldsLoadFailed}
                  className="h-9 px-5 bg-indigo-600 text-white hover:bg-indigo-700 rounded text-xs font-semibold transition-colors shadow-sm cursor-pointer"
                >
                  {selectedCampaign ? "Save Changes" : "Create Campaign"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 max-w-6xl mx-auto">
            <RecordActivityTimeline entityType="campaign" recordId={selectedCampaign.id} />
            <div className="flex flex-col lg:flex-row gap-6 items-stretch">
              <CustomFieldsEditor entityType="campaign" values={customFields} readOnly />
              {/* Main Content Column (Left) */}
              <div className="flex-1 space-y-5">
                {/* Performance Analysis Card */}
                <div className="bg-white border border-slate-200 rounded-lg p-5">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <span className="w-1.5 h-3 bg-indigo-600 rounded-full"></span>
                    Performance Analysis
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
                    {/* Left: ROI & Return Ratio Stats */}
                    <div className="space-y-3">
                      <div className="bg-slate-50 border border-slate-100 rounded-lg p-3.5 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Return on Investment (ROI)</p>
                          {(() => {
                            const spent = formData.actualCost || 0;
                            const revenue = formData.expectedRevenue || 0;
                            const roi = spent > 0 ? ((revenue - spent) / spent) * 100 : 0;
                            return (
                              <p className={`text-xl font-semibold tabular-nums tracking-tight ${roi >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                {roi >= 0 ? "+" : ""}{roi.toFixed(1)}%
                              </p>
                            );
                          })()}
                        </div>
                        <div className={`p-2 rounded ${
                          (formData.expectedRevenue - formData.actualCost) >= 0 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                        }`}>
                          <TrendingUp size={16} />
                        </div>
                      </div>

                      <div className="bg-slate-50 border border-slate-100 rounded-lg p-3.5 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Return Ratio</p>
                          <p className="text-xl font-semibold text-slate-800 tabular-nums tracking-tight">
                            {((formData.expectedRevenue / (formData.actualCost || 1))).toFixed(2)}x
                          </p>
                        </div>
                        <div className="p-2 rounded bg-indigo-50 text-indigo-600">
                          <BarChart3 size={16} />
                        </div>
                      </div>
                    </div>

                    {/* Right: Budget Utilization Progress */}
                    <div className="bg-slate-50 border border-slate-100 rounded-lg p-4 flex flex-col justify-center h-full">
                      <div className="flex justify-between items-center text-xs mb-2">
                        <span className="font-semibold text-slate-500 uppercase tracking-wider">Budget Utilization</span>
                        <span className="font-bold text-slate-800 tabular-nums">
                          {((formData.actualCost / (formData.budgetedCost || 1)) * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-2 rounded-full transition-[width] duration-[var(--duration-normal)] bg-indigo-600`}
                          style={{ width: `${Math.min((formData.actualCost / (formData.budgetedCost || 1)) * 100, 100)}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2 font-medium">
                        {formData.actualCost > formData.budgetedCost 
                          ? "Warning: Spent exceeds budget limit." 
                          : "Spent is within the allocated budget."}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Campaign Description Card */}
                <div className="bg-white border border-slate-200 rounded-lg p-5">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                    <span className="w-1.5 h-3 bg-slate-400 rounded-full"></span>
                    Campaign Objectives & Description
                  </p>
                  <div className="bg-slate-50 border-l-2 border-slate-300 rounded-r p-3.5">
                    <p className="text-slate-600 leading-relaxed text-xs whitespace-pre-wrap">
                      {formData.description || "No detailed description provided for this strategy."}
                    </p>
                  </div>
                </div>

                {/* Leads Generated */}
                <div className="bg-white border border-slate-200 rounded-lg p-5">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <span className="w-1.5 h-3 bg-purple-600 rounded-full"></span>
                    Leads Generated ({formData.leads?.length || 0})
                  </p>
                  {formData.leads && formData.leads.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[200px] overflow-y-auto pr-1" style={{ scrollbarWidth: 'thin' }}>
                      {formData.leads.map((lead) => (
                        <div key={lead.id} className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-100 rounded hover:border-slate-200 transition-colors">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 text-[10px] font-bold shrink-0">
                              {lead.name?.charAt(0).toUpperCase() || "?"}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-800 truncate">{lead.name}</p>
                              <p className="text-[10px] text-slate-400 truncate">{lead.company || "Direct Lead"}</p>
                            </div>
                          </div>
                          <span className={`inline-flex px-1.5 py-0.5 text-[9px] font-semibold rounded border ${
                            lead.leadStatus === "Won" 
                              ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                              : lead.leadStatus === "Lost"
                              ? "bg-red-50 text-red-700 border-red-100"
                              : "bg-blue-50 text-blue-700 border-blue-100"
                          }`}>
                            {lead.leadStatus}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-6 border border-dashed border-slate-200 rounded text-slate-400 bg-slate-50/50">
                      <Target size={24} className="opacity-30 mb-1.5" />
                      <p className="text-xs italic">No leads associated with this campaign yet.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Sidebar Column (Right) */}
              <div className="w-full lg:w-[280px] flex-shrink-0 space-y-5">
                {/* Financial Metrics */}
                <div className="bg-slate-900 rounded-lg p-5 text-white space-y-4">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <span className="w-1.5 h-3 bg-indigo-500 rounded-full"></span>
                    Financial Overview
                  </p>
                  
                  <div className="space-y-3 divide-y divide-slate-800">
                    <div>
                      <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Budgeted Cost</p>
                      <p className="text-xl font-bold tracking-tight tabular-nums">{formatCurrency(formData.budgetedCost)}</p>
                    </div>
                    
                    <div className="pt-3">
                      <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Actual Spent</p>
                      <p className="text-xl font-bold tracking-tight text-orange-400 tabular-nums">{formatCurrency(formData.actualCost)}</p>
                    </div>
                    
                    <div className="pt-3">
                      <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Expected Revenue</p>
                      <p className="text-xl font-bold tracking-tight text-emerald-400 tabular-nums">{formatCurrency(formData.expectedRevenue)}</p>
                    </div>
                  </div>
                </div>

                {/* Metadata / Context */}
                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <span className="w-1.5 h-3 bg-slate-600 rounded-full"></span>
                    Metadata & Context
                  </p>
                  
                  <div className="space-y-3">
                    <DetailItem
                      icon={<User size={14} />}
                      label="Campaign Owner"
                      value={
                        formData.campaignOwner ? (
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <div className="w-4 h-4 rounded-full bg-indigo-600 flex items-center justify-center text-white text-[8px] font-bold shrink-0">
                              {formData.campaignOwner.charAt(0).toUpperCase()}
                            </div>
                            <span className="text-xs text-slate-700 font-medium truncate">{formData.campaignOwner}</span>
                          </div>
                        ) : "—"
                      }
                    />
                    
                    <DetailItem 
                      icon={<Tag size={14} />} 
                      label="Campaign Type" 
                      value={
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 mt-0.5">
                          {formData.type}
                        </span>
                      } 
                    />

                    <DetailItem 
                      icon={<Calendar size={14} />} 
                      label="Timeline Duration" 
                      value={
                        <p className="text-xs text-slate-700 font-medium mt-0.5">{formData.startDate || "N/A"} to {formData.endDate || "N/A"}</p>
                      } 
                    />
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

function DetailItem({ icon, label, value }) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="mt-0.5 text-slate-400 shrink-0">{icon}</div>
      <div className="min-w-0">
        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{label}</p>
        <div className="text-xs text-slate-800 font-semibold">{value || "—"}</div>
      </div>
    </div>
  );
}

function FinanceCard({ label, value, formatCurrency, color }) {
  const colors = {
    indigo: "bg-indigo-50 border-indigo-100 text-indigo-950",
    orange: "bg-orange-50 border-orange-100 text-orange-950",
    emerald: "bg-emerald-50 border-emerald-100 text-emerald-950",
  };
  return (
    <div className={`border rounded-lg p-4 ${colors[color] || 'bg-slate-50 border-slate-200'}`}>
      <p className="text-[9px] font-bold uppercase tracking-wider opacity-60 mb-1">{label}</p>
      <p className="text-lg font-bold tracking-tight tabular-nums">{formatCurrency(value)}</p>
    </div>
  );
}

/* ================= REUSABLE COMPONENTS ================= */

function InputField({ label, name, type = "text", value, onChange, disabled, required }) {
  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <input
        type={type}
        value={value ?? ""}
        disabled={disabled}
        onChange={(e) => onChange(name, e.target.value)}
        className={`${inputCls} w-full`}
      />
    </div>
  );
}

function SelectField({ label, name, value, onChange, disabled, options, placeholder = "Select value", required = false }) {
  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <select
        value={value ?? ""}
        disabled={disabled || options.length === 0}
        onChange={(e) => onChange(name, e.target.value)}
        className={`${selectCls} w-full`}
      >
        <option value="">{placeholder}</option>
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


/* ================= MANAGE OPTIONS MODAL COMPONENT ================= */
function ManagePicklistsModal({ isOpen, onClose, onRefresh }) {
  const [picklists, setPicklists] = useState({ campaignOwners: [], campaignTypes: [] });
  const [activeTab, setActiveTab] = useState("owners"); // "owners" or "types"
  const [newValue, setNewValue] = useState("");
  const [loading, setLoading] = useState(false);

  const loadPicklists = async () => {
    setLoading(true);
    try {
      const response = await api.get('/config/crm-picklists');
      setPicklists({
        campaignOwners: response.data?.campaignOwners || [],
        campaignTypes: response.data?.campaignTypes || [],
      });
    } catch (error) {
      showError(error, 'Failed to load values');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadPicklists();
    }
  }, [isOpen]);

  const handleAdd = async () => {
    if (!newValue || !newValue.trim()) return;
    const cleanValue = newValue.trim();
    const field = activeTab === "owners" ? "campaign-owner" : "campaign-type";
    try {
      await api.post(`/config/crm-picklists/${field}/values`, { value: cleanValue });
      setNewValue("");
      await loadPicklists();
      onRefresh();
      showMessage('Option added successfully');
    } catch (error) {
      showError(error, 'Failed to add option');
    }
  };

  const handleDelete = async (id, value) => {
    if (!(await confirmAction(`Delete "${value}"?`))) return;
    const field = activeTab === "owners" ? "campaign-owner" : "campaign-type";
    try {
      await api.delete(`/config/crm-picklists/${field}/values/${id}`);
      await loadPicklists();
      onRefresh();
      showMessage('Option deleted successfully');
    } catch (error) {
      showError(error, 'Failed to delete option');
    }
  };

  if (!isOpen) return null;

  const currentValues = activeTab === "owners" ? picklists.campaignOwners : picklists.campaignTypes;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Manage Campaign Options"
      subtitle="Configure selectable values for Owners and Types"
      size="md"
    >
      <div className="p-8 space-y-6">
        {/* Sub-tabs */}
        <div className="flex gap-6 border-b border-slate-100 pb-2">
          <button
            onClick={() => { setActiveTab("owners"); setNewValue(""); }}
            className={`pb-2 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${
              activeTab === "owners" ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            Campaign Owners
          </button>
          <button
            onClick={() => { setActiveTab("types"); setNewValue(""); }}
            className={`pb-2 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${
              activeTab === "types" ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            Campaign Types
          </button>
        </div>

        {/* Add new value input */}
        <div className="flex gap-2">
          <input
            type="text"
            placeholder={activeTab === "owners" ? "Add new owner name..." : "Add new campaign type..."}
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            className="flex-1 px-4 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-sm"
          />
          <button
            onClick={handleAdd}
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-indigo-700 transition-all flex items-center gap-1"
          >
            <Plus size={14} /> Add
          </button>
        </div>

        {/* Value lists */}
        <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
          {loading ? (
            <p className="text-xs text-slate-400 italic py-4 text-center">Loading options...</p>
          ) : currentValues.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-8 border border-dashed border-slate-200 rounded-lg text-center">
              No values configured.
            </p>
          ) : (
            currentValues.map((item) => (
              <div key={item.id} className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-lg">
                <span className="text-xs font-bold text-slate-700">{item.value}</span>
                <button
                  onClick={() => handleDelete(item.id, item.value)}
                  className="p-1 text-slate-400 hover:text-red-600 hover:bg-white rounded transition-all"
                  title="Delete Option"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end pt-4 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-6 py-2.5 bg-slate-900 text-white rounded-lg text-[10px] font-black uppercase tracking-wider hover:bg-slate-800 transition-all"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
