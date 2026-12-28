import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "@/shared/api/httpClient.js";
import { getWorkspaceLabel } from "@/shared/lib/workspacePreferences.js";
import { formatCurrency, formatDate } from "@/shared/lib/formatters.js";
import { confirmAction, showError, showMessage } from "@/shared/lib/errors.js";
import { downloadElementAsPdf } from "@/shared/lib/downloads.js";
import { GridTableContainer, GridTableHeader, GridTableTh, GridTableTbody, GridTableTr, GridTableTd } from "@/shared/design/EnterpriseGrid.jsx";
import { Pagination, EmptyTableRow, inputCls, selectCls } from "@/shared/ui/layout/PageShell.jsx";
import SimpleStatCard from "@/shared/ui/cards/SimpleStatCard.jsx";
import {
  Plus, X, Pencil, Eye, Trash2, Download,
  Send, Copy, Receipt, Building2,
  CheckCircle2, Clock, XCircle, AlertCircle, TrendingUp,
  ArrowUpRight, FileText, Layers, Package,
  ChevronRight, ChevronDown, RotateCcw, Archive, Phone, Mail, Globe, ShoppingCart
} from "lucide-react";

import Modal from "@/shared/ui/overlay/Modal.jsx";
import CustomFieldsEditor from "@/shared/ui/forms/CustomFieldsEditor.jsx";
import RecordActivityTimeline from "@/shared/ui/forms/RecordActivityTimeline.jsx";
import SavedViewsControl from "@/shared/ui/layout/SavedViewsControl.jsx";
import CsvExportButton from "@/shared/ui/layout/CsvExportButton.jsx";

const API = "/api";

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════ */
export default function QuotationsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [quotes, setQuotes] = useState([]);
  const [leads, setLeads] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [boms, setBoms] = useState([]);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [modal, setModal] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [newQuoteCustomFields, setNewQuoteCustomFields] = useState({});
  const [quoteCustomFields, setQuoteCustomFields] = useState({});
  const [searchTerm, setSearchTerm] = useState(() => new URLSearchParams(window.location.search).get("search") || "");
  useEffect(() => { if (searchParams.has("search")) setSearchTerm(searchParams.get("search") || ""); }, [searchParams]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [leadFilter, setLeadFilter] = useState("All");
  const [selectedQuotes, setSelectedQuotes] = useState([]);
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const [form, setForm] = useState({
    leadId: "", campaignId: "", tax: 18, discount: 0,
    validFrom: new Date().toISOString().split('T')[0],
    validTo: "", notes: "",
    referenceNumber: "", contactPerson: "",
    shippingAddress: "",
    name: "Enterprise Proposal",
    items: [{ name: "", description: "", quantity: 1, price: 0 }],
  });

  async function fetchQuotes() {
    try { const r = await api.get(`${API}/quotations`); setQuotes(r.data); }
    catch (e) { console.error(e); }
  }

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    (async () => {
      try {
        const [quotesRes, leadsRes, campaignsRes, bomsRes, companyProfileRes] = await Promise.allSettled([
          api.get(`${API}/quotations`, { signal: controller.signal }),
          api.get(`${API}/leads`, { signal: controller.signal }),
          api.get(`${API}/campaigns`, { signal: controller.signal }),
          api.get(`${API}/boms`, { signal: controller.signal }),
          api.get(`${API}/company-profile`, { signal: controller.signal }),
        ]);

        if (active) {
          setQuotes(quotesRes.status === "fulfilled" ? (quotesRes.value.data || []) : []);
          setLeads(leadsRes.status === "fulfilled" ? (leadsRes.value.data || []) : []);
          setCampaigns(campaignsRes.status === "fulfilled" ? (campaignsRes.value.data || []) : []);
          setBoms(bomsRes.status === "fulfilled" ? (bomsRes.value.data || []) : []);
          setCompanyProfile(companyProfileRes.status === "fulfilled" ? (companyProfileRes.value.data || null) : null);
        }
      } catch (e) {
        if (e.name !== 'CanceledError') {
          console.error(e);
        }
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  /* ─── CALCULATIONS ─────────────────────────────────────── */
  const subtotal = useMemo(() => {
    const items = detailOpen ? (selectedQuote?.items || []) : form.items;
    return items.reduce((s, i) => s + (i.quantity || 0) * (i.price || 0), 0);
  }, [form.items, selectedQuote, detailOpen]);

  const taxAmount = useMemo(() => {
    const tax = detailOpen ? (selectedQuote?.tax || 0) : form.tax;
    return (subtotal * tax) / 100;
  }, [subtotal, form.tax, selectedQuote, detailOpen]);

  const total = useMemo(() => {
    const discount = detailOpen ? (selectedQuote?.discount || 0) : form.discount;
    return subtotal + taxAmount - discount;
  }, [subtotal, taxAmount, form.discount, selectedQuote, detailOpen]);

  /* ─── ANALYTICS ─────────────────────────────────────────── */
  const analytics = useMemo(() => {
    const totalValue = quotes.reduce((s, q) => s + (q.total || 0), 0);
    const accepted = quotes.filter(q => q.status === "Accepted");
    const acceptedValue = accepted.reduce((s, q) => s + (q.total || 0), 0);
    const pending = quotes.filter(q => ["Draft", "Sent", "Viewed"].includes(q.status));
    return {
      total: quotes.length, totalValue,
      accepted: accepted.length, acceptedValue,
      pending: pending.length,
      avgValue: quotes.length ? totalValue / quotes.length : 0,
      conversionRate: quotes.length ? (accepted.length / quotes.length) * 100 : 0,
    };
  }, [quotes]);

  /* ─── FILTERING & SORTING ───────────────────────────────── */
  const filteredQuotes = useMemo(() => {
    let f = quotes;
    if (searchTerm)
      f = f.filter(q =>
        q.quoteNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        q.lead?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    if (statusFilter !== "All") f = f.filter(q => q.status === statusFilter);
    if (leadFilter !== "All") f = f.filter(q => q.lead === leadFilter);
    return [...f].sort((a, b) => {
      if (sortBy === "newest") return new Date(b.createdAt) - new Date(a.createdAt);
      if (sortBy === "oldest") return new Date(a.createdAt) - new Date(b.createdAt);
      if (sortBy === "value-high") return (b.total || 0) - (a.total || 0);
      if (sortBy === "value-low") return (a.total || 0) - (b.total || 0);
      return 0;
    });
  }, [quotes, searchTerm, statusFilter, leadFilter, sortBy]);

  const totalPages = Math.ceil(filteredQuotes.length / ITEMS_PER_PAGE);
  const paginatedQuotes = filteredQuotes.slice(
    (currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE
  );

  /* ─── CRUD ───────────────────────────────────────────────── */
  const createQuote = async () => {
    if (!form.leadId) { showMessage("Please select a lead"); return; }
    if (form.items.some(i => !i.name || i.quantity <= 0 || i.price < 0)) {
      showMessage("Please fill all item details correctly"); return;
    }
    try {
      await api.post(`${API}/quotations`, { ...form, subtotal, total, customFields: newQuoteCustomFields });
      fetchQuotes(); setModal(false); resetForm();
      setNewQuoteCustomFields({});
    } catch (e) { showError(e, "Error creating quote"); }
  };

  const openDetail = async (id) => {
    try {
      const r = await api.get(`${API}/quotations/${id}`);
      const data = r.data;
      setSelectedQuote({
        ...data,
        validFrom: data.validFrom ?? data.valid_from,
        validTo: data.validTo ?? data.valid_to,
      });
      const fields = await api.get(`/api/v1/custom-fields/entities/quotation/${id}/values`);
      setQuoteCustomFields(fields.data?.values || {});
      setDetailOpen(true);
    } catch (e) { showError(e, "Error loading quote details"); }
  };

  const updateQuote = async () => {
    try {
      await api.put(`${API}/quotations/${selectedQuote.id}`, {
        ...selectedQuote, subtotal, total, customFields: quoteCustomFields,
      });
      const refreshed = await api.get(`${API}/quotations/${selectedQuote.id}`);
      const data = refreshed.data;
      setSelectedQuote({
        ...data,
        validFrom: data.validFrom ?? data.valid_from,
        validTo: data.validTo ?? data.valid_to,
      });
      fetchQuotes();
      showMessage("Quotation updated successfully.");
    } catch (e) { showError(e, "Error updating quote"); }
  };

  const deleteQuote = async (id, permanent = false) => {
    const msg = permanent
      ? "Permanently delete this quotation? This action is irreversible!"
      : "Archive this quotation? You can still view it in the list.";
    if (!(await confirmAction(msg))) return;

    try {
      await api.delete(`${API}/quotations/${id}${permanent ? "?permanent=true" : ""}`);
      fetchQuotes();
      if (detailOpen) setDetailOpen(false);
    } catch (e) { showError(e, "Error deleting quote"); }
  };

  const restoreQuote = async (id) => {
    try {
      await api.patch(`${API}/quotations/${id}/restore`);
      fetchQuotes();
    } catch (e) { showError(e, "Error restoring quote"); }
  };

  const duplicateQuote = async (quote) => {
    try {
      const r = await api.get(`${API}/quotations/${quote.id}`);
      const o = r.data;
      setForm({
        leadId: o.leadId || "", campaignId: o.campaignId || "",
        tax: o.tax || 18, discount: o.discount || 0,
        validFrom: new Date().toISOString().split('T')[0],
        validTo: "", notes: o.notes || "",
        items: o.items.map(i => ({
          name: i.name, description: i.description,
          quantity: i.quantity, price: i.price,
          bom_id: i.bom_id ? (((i.bom_type === "hierarchical" || i.bom_id.toString().startsWith("smp_")) && !i.bom_id.toString().startsWith("smp_")) ? `smp_${i.bom_id}` : ((i.bom_type === "standard" && !i.bom_id.toString().startsWith("hdr_")) ? `hdr_${i.bom_id}` : i.bom_id)) : "",
          material_id: i.material_id,
          characteristic_selections: i.characteristic_selections || {},
          matched_variant_code: i.matched_variant_code
        })),
      });
      setModal(true);
    } catch (e) { showError(e, "Error duplicating quote"); }
  };

  const convertToSalesOrder = async (id) => {
    const quoteId = Number(id);
    if (!Number.isInteger(quoteId) || quoteId <= 0) {
      showMessage("Please open a valid quotation before converting to Sales Order.");
      return;
    }
    if (!(await confirmAction("Convert this accepted quote to a Sales Order?"))) return;
    try {
      const r = await api.post(`${API}/quotations/${quoteId}/convert-to-so`);
      showMessage(`Sales Order created: ${r.data.salesOrderNumber}`);
      fetchQuotes();
      if (detailOpen) setDetailOpen(false);
      navigate("/sales-orders");
    } catch (e) { showError(e, "Error converting to Sales Order"); }
  };

  /* ─── BULK ───────────────────────────────────────────────── */
  const toggleSelectQuote = (id) =>
    setSelectedQuotes(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);

  const toggleSelectAll = () =>
    setSelectedQuotes(
      selectedQuotes.length === paginatedQuotes.length ? [] : paginatedQuotes.map(q => q.id)
    );

  const bulkDelete = async () => {
    if (!(await confirmAction(`Delete ${selectedQuotes.length} quotations?`))) return;
    try {
      await Promise.all(selectedQuotes.map(id => api.delete(`${API}/quotations/${id}`)));
      fetchQuotes(); setSelectedQuotes([]);
    } catch (e) { showError(e, "Error deleting quotations"); }
  };

  const bulkUpdateStatus = async (status) => {
    try {
      await Promise.all(
        selectedQuotes.map(id =>
          api.patch(`${API}/quotations/${id}/status`, { status })
        )
      );
      fetchQuotes(); setSelectedQuotes([]);
    } catch (e) { showError(e, "Error updating status"); }
  };

  /* ─── LINE ITEMS ─────────────────────────────────────────── */
  const updateItem = (index, field, value, isDetail = false) => {
    if (isDetail) {
      const u = [...selectedQuote.items];
      u[index][field] = value;
      setSelectedQuote({ ...selectedQuote, items: u });
    } else {
      const u = [...form.items];
      u[index][field] = value;
      setForm({ ...form, items: u });
    }
  };
  const addItem = (isDetail = false) => {
    const blank = { name: "", description: "", quantity: 1, price: 0 };
    if (isDetail)
      setSelectedQuote({ ...selectedQuote, items: [...selectedQuote.items, blank] });
    else
      setForm({ ...form, items: [...form.items, blank] });
  };
  const removeItem = (index, isDetail = false) => {
    if (isDetail)
      setSelectedQuote({ ...selectedQuote, items: selectedQuote.items.filter((_, i) => i !== index) });
    else
      setForm({ ...form, items: form.items.filter((_, i) => i !== index) });
  };
  const resetForm = () => setForm({
    leadId: "", campaignId: "", tax: 18, discount: 0,
    validFrom: new Date().toISOString().split('T')[0], validTo: "", notes: "",
    referenceNumber: "", contactPerson: "",
    paymentTerms: "100% Advance", deliveryTerms: "EXW - Ex Works",
    leadTime: "2-4 Weeks", shippingAddress: "",
    name: "Enterprise Proposal",
    items: [{ name: "", description: "", quantity: 1, price: 0 }],
  });

  /* ─── UI HELPERS ─────────────────────────────────────────── */
  const getStatusIcon = (status) => ({
    Draft: <Pencil size={11} strokeWidth={2.5} className="text-slate-600" />,
    Sent: <Send size={11} strokeWidth={2.5} className="text-blue-600" />,
    Viewed: <Eye size={11} strokeWidth={2.5} className="text-indigo-600" />,
    Accepted: <CheckCircle2 size={11} strokeWidth={2.5} className="text-emerald-600" />,
    Rejected: <XCircle size={11} strokeWidth={2.5} className="text-rose-600" />,
    Expired: <AlertCircle size={11} strokeWidth={2.5} className="text-amber-600" />,
  }[status] || null);

  const getStatusColor = (status) => ({
    Draft: "bg-slate-50/80 text-slate-700 border-slate-200/50 shadow-[0_1px_2px_rgba(148,163,184,0.05)]",
    Sent: "bg-blue-50/80 text-blue-800 border-blue-200/50 shadow-[0_1px_2px_rgba(59,130,246,0.05)]",
    Viewed: "bg-indigo-50/80 text-indigo-800 border-indigo-200/50 shadow-[0_1px_2px_rgba(99,102,241,0.05)]",
    Accepted: "bg-emerald-50/80 text-emerald-800 border-emerald-200/50 shadow-[0_1px_2px_rgba(16,185,129,0.05)]",
    Rejected: "bg-rose-50/80 text-rose-800 border-rose-200/50 shadow-[0_1px_2px_rgba(244,63,94,0.05)]",
    Expired: "bg-amber-50/80 text-amber-800 border-amber-200/50 shadow-[0_1px_2px_rgba(245,158,11,0.05)]",
  }[status] || "bg-slate-50 text-slate-600 border-slate-200");

  const fmt = (n) => formatCurrency(n, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const fmtDate = (d) => formatDate(d);

  /* ─── RENDER ─────────────────────────────────────────────── */
  return (
    <div className="h-full bg-slate-50 flex flex-col">
      {/* ── TOP BAR ────────────────────────────────────── */}
      <div className="shrink-0 bg-slate-50 px-6 pt-6 pb-5 border-b border-slate-200">
        <div className="max-w-[1600px] mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
            <div>
              <p className="text-[11px] font-semibold text-indigo-600 uppercase tracking-widest mb-1">Commerce</p>
              <h1 className="text-xl font-semibold text-slate-900 tracking-tight">{getWorkspaceLabel("quotations", "Quotation Registry")}</h1>
              <p className="text-xs text-slate-400 mt-0.5 font-medium">Commercial proposals, configuration status, and conversion pipeline.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setModal(true)}
                className="h-9 px-4 bg-indigo-600 text-white hover:bg-indigo-700 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus size={13} strokeWidth={2.5} /> Create Quotation
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <SimpleStatCard icon={<Receipt />} label="Total Registry" value={analytics.total.toLocaleString()} subValue={fmt(analytics.totalValue)} color="indigo" />
            <SimpleStatCard icon={<CheckCircle2 />} label="Accepted (PO)" value={analytics.accepted.toLocaleString()} subValue={fmt(analytics.acceptedValue)} color="emerald" />
            <SimpleStatCard icon={<Clock />} label="Pending Review" value={analytics.pending.toLocaleString()} subValue={`${analytics.conversionRate.toFixed(1)}% Conv.`} color="amber" />
            <SimpleStatCard icon={<TrendingUp />} label="Avg Valuation" value={fmt(analytics.avgValue)} subValue="Per Quote" color="slate" />
          </div>
        </div>
      </div>

      <div className="max-w-[1600px] w-full mx-auto px-6 pt-4 pb-4 flex-1 flex flex-col min-h-0 gap-4">
        {/* ── FILTERS ──────────────────────────────────── */}
        <div className="shrink-0 bg-white border border-slate-200 rounded-lg px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text" placeholder="Filter by quote # or lead…"
              value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
              className={`${inputCls} w-52`}
            />
            {[
              {
                value: statusFilter, onChange: e => setStatusFilter(e.target.value),
                options: [["All", "All Statuses"], ["Draft", "Draft"], ["Sent", "Sent"], ["Viewed", "Viewed"], ["Accepted", "Accepted"], ["Rejected", "Rejected"], ["Expired", "Expired"]],
              },
              {
                value: leadFilter, onChange: e => setLeadFilter(e.target.value),
                options: [["All", "All Leads"], ...[...new Set(quotes.map(q => q.lead).filter(Boolean))].map(l => [l, l])],
              },
              {
                value: sortBy, onChange: e => setSortBy(e.target.value),
                options: [["newest", "Newest First"], ["oldest", "Oldest First"], ["value-high", "Highest Value"], ["value-low", "Lowest Value"]],
              },
            ].map((sel, idx) => (
              <select key={idx} value={sel.value} onChange={sel.onChange} className={selectCls}>
                {sel.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            ))}
            <SavedViewsControl
              moduleKey="quotations"
              currentView={{ searchTerm, statusFilter, leadFilter, sortBy }}
              onApply={(view) => { setSearchTerm(view.searchTerm || ""); setStatusFilter(view.statusFilter || "All"); setLeadFilter(view.leadFilter || "All"); setSortBy(view.sortBy || "newest"); setCurrentPage(1); }}
            />
            <CsvExportButton filename="quotations.csv" rows={filteredQuotes} columns={[
              { key: "quoteNumber", label: "Quotation" }, { key: "lead", label: "Lead" },
              { key: "status", label: "Status" }, { key: "subtotal", label: "Subtotal" },
              { key: "tax", label: "Tax" }, { key: "total", label: "Total" }, { key: "createdAt", label: "Created at" },
            ]} />
          </div>
        </div>

        {selectedQuotes.length > 0 && (
          <div className="shrink-0 flex flex-wrap items-center gap-3 p-3 bg-indigo-50 rounded-lg border border-indigo-100">
            <span className="text-sm font-semibold text-indigo-900">{selectedQuotes.length} selected</span>
            <button onClick={() => bulkUpdateStatus("Sent")} className="text-sm px-3 py-1.5 bg-white border border-indigo-200 rounded-lg hover:bg-indigo-50 transition-colors font-medium">Mark as Sent</button>
            <button onClick={() => bulkUpdateStatus("Accepted")} className="text-sm px-3 py-1.5 bg-white border border-emerald-200 text-emerald-700 rounded-lg hover:bg-emerald-50 transition-colors font-medium">Mark as Accepted</button>
            <button onClick={bulkDelete} className="text-sm px-3 py-1.5 bg-white border border-red-200 text-red-600 rounded-lg hover:bg-red-50 transition-colors font-medium">Delete</button>
            <button onClick={() => setSelectedQuotes([])} className="text-sm text-slate-500 hover:text-slate-900 ml-auto font-medium">Clear selection</button>
          </div>
        )}

        <div
          className="flex-1 min-h-0 overflow-y-auto bg-white rounded-lg border border-slate-200"
          style={{ scrollbarWidth: 'thin', scrollbarColor: '#e2e8f0 transparent' }}
        >
          <GridTableContainer className="border-0 rounded-none">
          <GridTableHeader>
            <GridTableTh className="w-10 sticky left-0 z-(--z-sticky) bg-sunken">
              <input type="checkbox"
                aria-label="Select all quotations"
                checked={selectedQuotes.length === paginatedQuotes.length && paginatedQuotes.length > 0}
                onChange={toggleSelectAll}
                className="rounded border-control text-ink focus:ring-accent cursor-pointer"
              />
            </GridTableTh>
            <GridTableTh className="w-32">Quotation ID</GridTableTh>
            <GridTableTh className="w-48">Proposal Name</GridTableTh>
            <GridTableTh className="w-64">Commercial Lead</GridTableTh>
            <GridTableTh className="w-48">Campaign / Ref</GridTableTh>
            <GridTableTh className="w-32">Date Issue</GridTableTh>
            <GridTableTh className="w-40 text-right">Valuation</GridTableTh>
            <GridTableTh className="w-40 text-center">Lifecycle</GridTableTh>
            <GridTableTh className="text-right">Actions</GridTableTh>
          </GridTableHeader>
          <GridTableTbody>
            {paginatedQuotes.length === 0 ? (
              <EmptyTableRow
                colSpan={9}
                icon={FileText}
                message="No records found matching current parameters."
              />
            ) : paginatedQuotes.map(q => {
              const lead = leads.find(l => String(l.id) === String(q.leadId) || l.name === q.lead);
              return (
                <GridTableTr
                  key={q.id}
                  isActive={q.is_active}
                  onClick={() => q.is_active && openDetail(q.id)}
                >
                  <GridTableTd className="sticky left-0 bg-surface group-hover:bg-accent-soft/60" onClick={e => e.stopPropagation()}>
                    <input type="checkbox" aria-label={`Select quotation ${q.quoteNumber}`} checked={selectedQuotes.includes(q.id)}
                      onChange={() => toggleSelectQuote(q.id)}
                      className="rounded border-control text-ink focus:ring-accent cursor-pointer"
                    />
                  </GridTableTd>
                  <GridTableTd>
                    <span className="text-body font-semibold text-ink font-mono tabular-nums tracking-tight">{q.quoteNumber}</span>
                  </GridTableTd>
                  <GridTableTd>
                    <span className="text-xs text-slate-700 truncate block max-w-[160px]" title={q.name || "Enterprise Proposal"}>
                      {q.name || "Enterprise Proposal"}
                    </span>
                  </GridTableTd>
                  <GridTableTd>
                    <div className="flex items-center gap-1.5 truncate">
                      <div className="w-5 h-5 rounded bg-slate-800 flex items-center justify-center text-white text-[9px] font-semibold shrink-0">
                        {q.lead?.charAt(0).toUpperCase() || "?"}
                      </div>
                      <div className="min-w-0">
                        <span className="font-medium text-slate-800 truncate block" title={q.lead}>{q.lead || "—"}</span>
                        {lead?.company && <span className="text-[10px] text-slate-400 truncate block">{lead.company}</span>}
                      </div>
                    </div>
                  </GridTableTd>
                  <GridTableTd>
                    {q.campaign
                      ? <span className="inline-flex px-2 py-0.5 text-[10px] font-medium rounded bg-slate-100 text-slate-600">{q.campaign}</span>
                      : <span className="text-slate-300 text-[10px]">—</span>}
                  </GridTableTd>
                  <GridTableTd>
                    <span className="text-slate-500 tabular-nums">{fmtDate(q.createdAt)}</span>
                  </GridTableTd>
                  <GridTableTd className="text-right">
                    <span className="font-semibold text-slate-800 tabular-nums tracking-tighter">{fmt(q.total)}</span>
                  </GridTableTd>
                  <GridTableTd className="text-center">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded border ${getStatusColor(q.status)}`}>
                      {getStatusIcon(q.status)}
                      {q.status}
                    </span>
                  </GridTableTd>
                  <GridTableTd className="text-right" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openDetail(q.id)}
                        disabled={!q.is_active}
                        className="size-7 flex items-center justify-center text-ink-muted hover:text-ink hover:bg-sunken rounded-full transition-colors disabled:opacity-30 cursor-pointer"
                        title="View Record"
                        aria-label={`View quotation ${q.quoteNumber}`}
                      >
                        <Pencil size={13} />
                      </button>
                      {q.is_active ? (
                        <button
                          type="button"
                          onClick={() => deleteQuote(q.id, false)}
                          className="size-7 flex items-center justify-center text-ink-muted hover:text-warning hover:bg-warning-soft rounded-full transition-colors cursor-pointer"
                          title="Archive Record"
                          aria-label={`Archive quotation ${q.quoteNumber}`}
                        >
                          <Archive size={13} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => restoreQuote(q.id)}
                          className="size-7 flex items-center justify-center text-ink-muted hover:text-success hover:bg-success-soft rounded-full transition-colors cursor-pointer"
                          title="Recover Record"
                          aria-label={`Recover quotation ${q.quoteNumber}`}
                        >
                          <RotateCcw size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteQuote(q.id, !q.is_active)}
                        className="size-7 flex items-center justify-center text-ink-muted hover:text-danger hover:bg-danger-soft rounded-full transition-colors cursor-pointer"
                        title={q.is_active ? "Direct Delete" : "Permanent Delete"}
                        aria-label={q.is_active ? `Delete quotation ${q.quoteNumber}` : `Permanently delete quotation ${q.quoteNumber}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </GridTableTd>
                </GridTableTr>
              );
            })}
          </GridTableTbody>
          </GridTableContainer>
          <Pagination currentPage={currentPage} totalPages={totalPages} totalItems={filteredQuotes.length} pageSize={ITEMS_PER_PAGE} onPageChange={setCurrentPage} />
        </div>
      </div>

      {/* ── CREATE MODAL ──────────────────────────────────────── */}
      {modal && (
        <CreateModal
          form={form} setForm={setForm}
          customFields={newQuoteCustomFields} setCustomFields={setNewQuoteCustomFields}
          leads={leads} campaigns={campaigns} boms={boms}
          subtotal={subtotal} taxAmount={taxAmount} total={total}
          updateItem={updateItem} addItem={addItem} removeItem={removeItem}
          onSubmit={createQuote}
          onClose={() => { setModal(false); resetForm(); }}
        />
      )}

      {/* ── DETAIL MODAL ─────────────────────────────────────── */}
      {detailOpen && selectedQuote && (
        <DetailModal
          quote={selectedQuote} setQuote={setSelectedQuote}
          customFields={quoteCustomFields} setCustomFields={setQuoteCustomFields}
          leads={leads} campaigns={campaigns} boms={boms} companyProfile={companyProfile}
          updateItem={updateItem} addItem={addItem} removeItem={removeItem}
          onUpdate={updateQuote} onDelete={deleteQuote}
          onDuplicate={duplicateQuote} onConvert={convertToSalesOrder}
          onClose={() => setDetailOpen(false)}
          fmt={fmt} fmtDate={fmtDate}
          fetchQuotes={fetchQuotes}
        />
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   CREATE MODAL
═══════════════════════════════════════════════════════════ */
function CreateModal({ form, setForm, customFields, setCustomFields, leads, campaigns, boms, subtotal, taxAmount, total,
  updateItem, addItem, removeItem, onSubmit, onClose }) {
  const selLead = leads.find(l => String(l.id) === String(form.leadId));

  return (
    <Modal 
      isOpen={true} 
      onClose={onClose} 
      title="Create Quotation" 
      subtitle="Commercial Projection & Configuration"
      size="lg"
    >
      <div className="space-y-8">
        {/* Lead & Campaign */}
        <div className="grid grid-cols-2 gap-8">
          <Field label="Lead Registry Entry" required>
            <select
              value={form.leadId}
              onChange={e => {
                const lid = e.target.value;
                const l = leads.find(x => String(x.id) === String(lid));
                setForm({
                  ...form,
                  leadId: lid,
                  contactPerson: l ? l.name : form.contactPerson,
                  shippingAddress: l ? (l.companyAddress || "") : form.shippingAddress
                });
              }}
              className="w-full h-11 border border-slate-300 rounded-lg px-3 bg-white focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none text-sm text-slate-900 transition-all">
              <option value="">SELECT LEAD...</option>
              {leads.map(l => (
                <option key={l.id} value={l.id}>{l.name}{l.company ? ` (${l.company})` : ""}</option>
              ))}
            </select>
          </Field>
          <Field label="Commercial Campaign">
            <select value={form.campaignId} onChange={e => setForm({ ...form, campaignId: e.target.value })}
              className="w-full h-11 border border-slate-300 rounded-lg px-3 bg-white focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none text-sm text-slate-900 transition-all">
              <option value="">NO ACTIVE CAMPAIGN</option>
              {campaigns.filter(c => c.is_active !== false).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        </div>

          {/* Lead Preview */}
          {selLead && (
            <div className="bg-indigo-50/60 border border-indigo-100 rounded-lg p-5">
              <div className="flex items-center gap-4 mb-3">
                <div className="w-11 h-11 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-semibold text-lg">
                  {selLead.name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold text-slate-900">{selLead.name}</p>
                  <p className="text-sm text-slate-500">{selLead.company || "—"}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-slate-400">Email: </span><span className="font-medium text-slate-700">{selLead.email || "—"}</span></div>
                <div><span className="text-slate-400">Phone: </span><span className="font-medium text-slate-700">{selLead.phone || "—"}</span></div>
                {selLead.pincode && <div><span className="text-slate-400">Pincode: </span><span className="font-medium text-slate-700">{selLead.pincode}</span></div>}
              </div>
              {selLead.companyAddress && (
                <div className="mt-3 text-xs text-slate-500 italic border-t border-indigo-100 pt-2">
                  <span className="font-semibold non-italic">Address: </span>{selLead.companyAddress}
                </div>
              )}
            </div>
          )}

        {/* Industrial Details Section */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-6 space-y-6">
            <p className="text-xs font-semibold text-slate-600 mb-2">Commercial & Logistics</p>
            <div className="grid grid-cols-2 gap-5">
              <Field label="Quotation Name / Title" required>
                <input type="text" value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Enterprise Proposal"
                  className="w-full h-11 border border-slate-300 rounded-lg px-3 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm"
                />
              </Field>
              <Field label="Customer Reference">
                <input type="text" value={form.referenceNumber}
                  onChange={e => setForm({ ...form, referenceNumber: e.target.value })}
                  placeholder="PO # or Inquiry Ref"
                  className="w-full h-11 border border-slate-300 rounded-lg px-3 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-5">
              <Field label="Contact Person">
                <div className="space-y-2">
                  <select
                    className="w-full h-10 border border-slate-300 rounded-lg px-3 text-sm bg-white focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none"
                    value={selLead && form.contactPerson === selLead.name ? "lead" : "custom"}
                    onChange={(e) => {
                      if (e.target.value === "lead") setForm({ ...form, contactPerson: selLead?.name || "" });
                      else setForm({ ...form, contactPerson: "" });
                    }}
                  >
                    <option value="lead">Primary: {selLead?.name || "Select Lead first"}</option>
                    <option value="custom">Add Another Contact / Custom...</option>
                  </select>
                  {(form.contactPerson !== selLead?.name || !selLead) && (
                    <input type="text" value={form.contactPerson}
                      onChange={e => setForm({ ...form, contactPerson: e.target.value })}
                      placeholder="Enter contact name"
                      className="w-full h-11 border border-slate-300 rounded-lg px-3 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm"
                    />
                  )}
                </div>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-5">
              <Field label="Shipping Address">
                <div className="space-y-2">
                  <select
                    className="w-full h-10 border border-slate-300 rounded-lg px-3 text-sm bg-white focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none"
                    value={selLead && form.shippingAddress === selLead.companyAddress ? "lead" : "custom"}
                    onChange={(e) => {
                      if (e.target.value === "lead") setForm({ ...form, shippingAddress: selLead?.companyAddress || "" });
                      else setForm({ ...form, shippingAddress: "" });
                    }}
                  >
                    <option value="lead">Use Lead Address: {selLead?.companyAddress ? (selLead.companyAddress.substring(0, 40) + "...") : "N/A"}</option>
                    <option value="custom">Deliver to Custom Site / New Address...</option>
                  </select>
                  {(form.shippingAddress !== selLead?.companyAddress || !selLead) && (
                    <textarea rows={2} value={form.shippingAddress}
                      onChange={e => setForm({ ...form, shippingAddress: e.target.value })}
                      placeholder="Enter site delivery address"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm"
                    />
                  )}
                </div>
              </Field>
            </div>
          </div>

          {/* Validity Period */}
          <div className="grid grid-cols-2 gap-5">
            <Field label="Valid From">
              <input type="date" value={form.validFrom}
                onChange={e => setForm({ ...form, validFrom: e.target.value })}
                className="w-full h-11 border border-slate-300 rounded-lg px-3 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm font-medium"
              />
            </Field>
            <Field label="Valid Until">
              <input type="date" value={form.validTo}
                onChange={e => setForm({ ...form, validTo: e.target.value })}
                className="w-full h-11 border border-slate-300 rounded-lg px-3 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm font-medium"
              />
            </Field>
          </div>

          {/* Items */}
          <Field label="Line Items">
            <LineItems items={form.items} boms={boms}
              updateItem={(i, f, v) => updateItem(i, f, v, false)}
              addItem={() => addItem(false)}
              removeItem={i => removeItem(i, false)}
            />
          </Field>

          <Field label="Notes & Terms">
            <textarea rows={3} value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })}
              placeholder="Payment terms, delivery conditions, special notes..."
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm"
            />
          </Field>

          <CustomFieldsEditor entityType="quotation" values={customFields} onChange={setCustomFields} />

          <Summary subtotal={subtotal} taxAmount={taxAmount} total={total}
            tax={form.tax} discount={form.discount}
            setTax={v => setForm({ ...form, tax: v })}
            setDiscount={v => setForm({ ...form, discount: v })}
          />

        <div className="flex gap-3 pt-6 border-t border-slate-100">
          <button onClick={onClose} className="flex-1 h-11 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors">Cancel</button>
          <button onClick={onSubmit} className="flex-[2] h-11 bg-slate-900 text-white rounded-lg text-sm font-medium shadow-sm hover:bg-black transition-colors">Create Quotation</button>
        </div>
      </div>
    </Modal>
  );
}

/* ═══════════════════════════════════════════════════════════
   BOM TREE BUILDER
═══════════════════════════════════════════════════════════ */
const buildTree = (items) => {
  if (!items || items.length === 0) return [];
  const map = {};
  const tree = [];
  items.forEach(item => {
    map[item.id] = { ...item, children: [] };
  });
  items.forEach(item => {
    if (item.parent_id && map[item.parent_id]) {
      map[item.parent_id].children.push(map[item.id]);
    } else {
      tree.push(map[item.id]);
    }
  });
  return tree;
};

/* ═══════════════════════════════════════════════════════════
   DETAIL MODAL
═══════════════════════════════════════════════════════════ */
function DetailModal({
  quote, setQuote, customFields, setCustomFields, leads, campaigns, companyProfile,
  updateItem, addItem, removeItem,
  onUpdate, onDelete, onDuplicate, onConvert, onClose,
  fmt, fmtDate, boms, fetchQuotes
}) {
  const PREVIEW_PAGE_WIDTH = 794;
  const PREVIEW_MIN_PAGE_HEIGHT = 1123;
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState("details");
  const [previewScale, setPreviewScale] = useState(1);
  const [hiddenCharacteristics, setHiddenCharacteristics] = useState([]);
  const [versions, setVersions] = useState([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const previewViewportRef = useRef(null);
  const previewPageRef = useRef(null);
  const isPreviewTab = tab === "terms";

  const fetchVersions = useCallback(async () => {
    setLoadingVersions(true);
    try {
      const res = await api.get(`${API}/quotations/${quote.id}/versions`);
      setVersions(res.data);
    } catch (err) {
      console.error("Error fetching versions:", err);
    } finally {
      setLoadingVersions(false);
    }
  }, [quote.id]);

  const handleViewVersion = async (versionNumber) => {
    try {
      const res = await api.get(`${API}/quotations/${quote.id}/versions/${versionNumber}`);
      setQuote(res.data);
      setTab("details");
      setEditing(false);
    } catch (err) {
      showError(err, "Unable to load historical version");
    }
  };

  const handleRestoreVersion = async (versionNumber) => {
    if (!(await confirmAction(`Are you sure you want to restore version v${versionNumber} as the active quotation?`))) {
      return;
    }
    try {
      await api.post(`${API}/quotations/${quote.id}/versions/${versionNumber}/restore`);
      showMessage(`Version v${versionNumber} restored successfully.`);
      const refreshed = await api.get(`${API}/quotations/${quote.id}`);
      setQuote({
        ...refreshed.data,
        validFrom: refreshed.data.validFrom ?? refreshed.data.valid_from,
        validTo: refreshed.data.validTo ?? refreshed.data.valid_to,
      });
      if (fetchQuotes) fetchQuotes();
      setTab("details");
    } catch (err) {
      showError(err, "Unable to restore version");
    }
  };

  const handleDeleteVersion = async (versionNumber) => {
    if (!(await confirmAction(`Are you sure you want to permanently delete version v${versionNumber}? This action is irreversible.`))) {
      return;
    }
    try {
      await api.delete(`${API}/quotations/${quote.id}/versions/${versionNumber}`);
      showMessage(`Version v${versionNumber} deleted successfully.`);
      fetchVersions();
      if (quote.versionNumber === versionNumber) {
        const refreshed = await api.get(`${API}/quotations/${quote.id}`);
        setQuote({
          ...refreshed.data,
          validFrom: refreshed.data.validFrom ?? refreshed.data.valid_from,
          validTo: refreshed.data.validTo ?? refreshed.data.valid_to,
        });
      }
      if (fetchQuotes) fetchQuotes();
    } catch (err) {
      showError(err, "Unable to delete version");
    }
  };

  useEffect(() => {
    if (quote.id && tab === "versions") {
      fetchVersions();
    }
  }, [quote.id, tab, fetchVersions]);

  const handleSave = async () => {
    try {
      await onUpdate();
      setEditing(false);
      if (quote.id) {
        const res = await api.get(`${API}/quotations/${quote.id}/versions`);
        setVersions(res.data);
      }
    } catch (err) {
      console.error("Save failed", err);
      showError(err, "Unable to save quotation edits");
    }
  };

  const handleDownloadPreview = async () => {
    if (tab !== "terms") {
      setTab("terms");
      showMessage("Switched to Terms & Preview tab. Click download again to export the preview PDF.");
      return;
    }
    try {
      const baseName = String(quote.quoteNumber || `Quote_${quote.id}`)
        .trim()
        .replace(/[\\/:*?"<>|]/g, "_");
      const filename = `${baseName}.pdf`;
      await downloadElementAsPdf(previewPageRef.current, filename);
    } catch (e) {
      showError(e, "Error downloading preview PDF");
    }
  };

  const lead = leads?.find(l => String(l.id) === String(quote.leadId) || l.name === quote.lead);
  const campaign = campaigns?.find(c => c.name === quote.campaign);
  const resolvedCompanyProfile = quote.companyProfile || companyProfile;

  const localSubtotal = useMemo(() => {
    return (quote.items || []).reduce((s, i) => s + (i.quantity || 0) * (i.price || 0), 0);
  }, [quote.items]);

  const localTaxAmount = useMemo(() => {
    return (localSubtotal * (quote.tax || 0)) / 100;
  }, [localSubtotal, quote.tax]);

  const localTotal = useMemo(() => {
    return localSubtotal + localTaxAmount - (quote.discount || 0);
  }, [localSubtotal, localTaxAmount, quote.discount]);

  const footerContactValues = useMemo(() => {
    const defaults = [
      resolvedCompanyProfile?.phone || "",
      resolvedCompanyProfile?.email || "",
      resolvedCompanyProfile?.website || "",
    ].map((v) => String(v || "").trim()).filter(Boolean);

    const raw = String(
      quote.previewFooterContact
      || defaults.join(" | ")
      || "+91 98765 43210 | sales@bopppackaging.com | www.bopppackaging.com"
    );
    const parsed = raw.split("|").map((v) => v.trim()).filter(Boolean);
    return {
      phone: parsed[0] || defaults[0] || "",
      email: parsed[1] || defaults[1] || "",
      website: parsed[2] || defaults[2] || "",
      combined: raw,
    };
  }, [quote.previewFooterContact, resolvedCompanyProfile?.phone, resolvedCompanyProfile?.email, resolvedCompanyProfile?.website]);

  const previewColumns = useMemo(() => {
    const allItems = (quote.items || []).map((item, idx) => ({ ...item, _sourceIndex: idx }));
    const bomItems = allItems.filter((item) => item?.bom_id);
    const cols = bomItems.length > 0 ? bomItems : allItems;
    if (cols.length > 0) return cols;
    return [{
      name: "Standard Option",
      quantity: 0,
      price: 0,
      description: "Configuration details as per finalized technical discussion.",
      characteristic_selections: {},
      _sourceIndex: -1,
    }];
  }, [quote.items]);

  const previewCharacteristicKeys = useMemo(() => {
    const keys = new Set();
    previewColumns.forEach((item) => {
      Object.keys(item.characteristic_selections || {}).forEach((key) => keys.add(key));
    });
    return [...keys];
  }, [previewColumns]);

  const formatCharacteristicLabel = (key) => {
    const base = String(key || "").replace(/_/g, " ").replace(/\s+/g, " ").trim();
    if (!base) return "Specification";
    if (base === base.toUpperCase()) return base;
    return base.replace(/\b\w/g, (ch) => ch.toUpperCase());
  };

  const updatePreviewItemField = (sourceIndex, field, value) => {
    if (!Number.isInteger(sourceIndex) || sourceIndex < 0) return;
    setQuote((prev) => {
      const items = [...(prev.items || [])];
      const current = items[sourceIndex] || {};
      items[sourceIndex] = { ...current, [field]: value };
      return { ...prev, items };
    });
  };

  const updatePreviewCharacteristic = (sourceIndex, key, value) => {
    if (!Number.isInteger(sourceIndex) || sourceIndex < 0 || !key) return;
    setQuote((prev) => {
      const items = [...(prev.items || [])];
      const current = items[sourceIndex] || {};
      items[sourceIndex] = {
        ...current,
        characteristic_selections: {
          ...(current.characteristic_selections || {}),
          [key]: value,
        },
      };
      return { ...prev, items };
    });
  };

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const resolveAll = async () => {
      let changed = false;
      const updatedItems = await Promise.all((quote.items || []).map(async (it) => {
        const needsResolution = it.bom_id && (!it.components || it.components.length === 0 || tab === "items");
        if (needsResolution) {
          try {
            const fullBomId = (it.bom_type === "hierarchical" || it.bom_type === "Hierarchical")
              ? `smp_${it.bom_id}`
              : `hdr_${it.bom_id}`;
            const res = await api.post(`${API}/boms/resolve-components`, {
              bom_id: fullBomId,
              selections: it.characteristic_selections || {}
            }, { signal: controller.signal });
            const newComps = res.data.components || [];
            if (JSON.stringify(it.components) !== JSON.stringify(newComps)) {
              changed = true;
              return { ...it, components: newComps };
            }
          } catch (err) {
            if (err.name !== 'CanceledError') {
              console.error("Resolution failed", err);
            }
          }
        }
        return it;
      }));

      if (changed && active) {
        setQuote(prev => (
          prev && prev.id === quote.id
            ? { ...prev, items: updatedItems }
            : prev
        ));
      }
    };

    if (quote.items && quote.items.length > 0) resolveAll();

    return () => {
      active = false;
      controller.abort();
    };
  }, [quote.id, quote.items, setQuote, tab]);

  useEffect(() => {
    if (tab !== "terms") return;

    const viewport = previewViewportRef.current;
    const page = previewPageRef.current;
    if (!viewport || !page) return;

    const updateScale = () => {
      const horizontalPadding = 32;
      const availableWidth = Math.max(viewport.clientWidth - horizontalPadding, 360);
      const widthScale = availableWidth / PREVIEW_PAGE_WIDTH;
      const next = Math.min(widthScale, 1);
      setPreviewScale(Number.isFinite(next) && next > 0 ? next : 1);
    };

    requestAnimationFrame(updateScale);

    const observer = new ResizeObserver(() => requestAnimationFrame(updateScale));
    observer.observe(viewport);
    observer.observe(page);
    window.addEventListener("resize", updateScale);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScale);
    };
  }, [tab, editing, PREVIEW_PAGE_WIDTH, previewColumns.length, previewCharacteristicKeys.length, quote.items, quote.tax, quote.discount]);

  return (
    <Modal 
      isOpen={true} 
      onClose={onClose} 
      title={quote.quoteNumber || "Commercial Proposal"} 
      subtitle={
        <div className="flex flex-wrap items-center gap-3 mt-1 text-slate-500 font-sans text-xs">
          <span>Operational ID: {quote.id}</span>
          <span>•</span>
          <span>Issued {fmtDate(quote.createdAt)}</span>
          <span>•</span>
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
            quote.isCurrent !== false
              ? "bg-indigo-50 text-indigo-800 border border-indigo-200"
              : "bg-amber-50 text-amber-800 border border-amber-200"
          }`}>
            Version: {quote.versionLabel || `v${quote.versionNumber || 1}`} ({quote.isCurrent !== false ? "Current" : "Historical Version"})
          </span>
        </div>
      }
      size="xl"
      maxHeightClass="max-h-[96vh]"
      contentScrollable={false}
      contentPaddingClass="p-0"
      contentClassName="flex flex-col bg-slate-50/70"
      actions={
        <div className="flex gap-2">
          {!editing && quote.status === "Accepted" && (
            <button
              onClick={() => onConvert(quote.id)}
              className="h-12 px-6 bg-indigo-600 text-white rounded-lg text-[10px] font-black uppercase tracking-[0.2em] shadow-md shadow-indigo-200 hover:bg-indigo-700 transition-all flex items-center gap-2"
            >
              <ShoppingCart size={14} /> Convert
            </button>
          )}
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="h-12 px-6 bg-slate-900 text-white rounded-lg text-[10px] font-black uppercase tracking-[0.2em] shadow-md shadow-slate-200 hover:bg-slate-800 transition-all flex items-center gap-3"
            >
              <Pencil size={14} strokeWidth={3} /> Modify Parameters
            </button>
          )}
          <button
            onClick={handleDownloadPreview}
            className="h-12 px-5 bg-white border border-slate-200 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] text-indigo-600 hover:bg-indigo-50 transition-all flex items-center gap-2 shadow-sm"
          >
            <Download size={14} strokeWidth={2.5} />
          </button>
          <button
            onClick={() => onDuplicate(quote)}
            className="h-12 px-5 bg-white border border-slate-200 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] text-slate-600 hover:bg-slate-50 transition-all flex items-center gap-2 shadow-sm"
          >
            <Copy size={14} strokeWidth={2.5} />
          </button>
          <button
            onClick={() => onDelete(quote.id, false)}
            className="h-12 px-5 bg-white border border-slate-200 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-slate-900 transition-all flex items-center gap-2 shadow-sm"
          >
            <Archive size={14} strokeWidth={2.5} />
          </button>
          <button
            onClick={() => onDelete(quote.id, true)}
            className="h-12 px-5 bg-white border border-rose-100 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] text-rose-500 hover:bg-rose-500 hover:text-white transition-all flex items-center gap-2 shadow-sm"
          >
            <Trash2 size={14} strokeWidth={2.5} />
          </button>
        </div>
      }
    >
      <div className="flex flex-col h-full min-h-0">
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Tab Navigation */}
          <div className="px-8 border-b border-slate-100 flex gap-8 bg-white flex-shrink-0">
            {[
              { id: "details", label: "Details", icon: <Layers size={14} /> },
              { id: "items", label: "Items", icon: <Package size={14} /> },
              { id: "terms", label: "Terms & Preview", icon: <FileText size={14} /> },
              { id: "versions", label: "Versions", icon: <RotateCcw size={14} /> }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`py-4 text-[10px] font-bold uppercase tracking-widest border-b-2 transition-all ${tab === t.id
                    ? "border-slate-900 text-slate-900"
                    : "border-transparent text-slate-400 hover:text-slate-500"
                  }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Modal Body */}
          <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50/40 p-6">
            <div className={isPreviewTab ? "h-full" : "max-w-6xl mx-auto space-y-6"}>
            {editing && quote.isCurrent === false && (
              <div className="bg-amber-50 border-l-4 border-amber-500 text-amber-800 p-4 rounded-r-lg shadow-sm">
                <div className="flex items-center gap-2">
                  <AlertCircle size={16} className="text-amber-600" />
                  <p className="font-bold text-xs uppercase tracking-wider">Modifying Historical Version</p>
                </div>
                <p className="text-xs mt-1 leading-relaxed">
                  You are editing version <strong>{quote.versionLabel || `v${quote.versionNumber}`}</strong>. Saving these changes will automatically create a new current version (v{quote.versionNumber + 1} or higher) as the active quotation, preserving this history.
                </p>
              </div>
            )}

            {(tab === "details" || tab === "items") ? (
              <div className="flex flex-col lg:flex-row gap-12 items-start relative">
                {/* Left Side: Details or Items */}
                <div className="flex-1 min-w-0 overflow-hidden space-y-8">

                  {tab === "details" && (
                    <>
                      {/* Section 01: Core Info */}
                      <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-8">
                          <h3 className="text-sm font-display font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                            <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>
                            Quotation Specifics
                          </h3>
                          {editing && (
                            <span className="text-[10px] text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded">EDIT MODE</span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                          <Field label="Quotation Name">
                            {editing
                              ? <input className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-600 focus:bg-white outline-none text-sm font-semibold transition-all" value={quote.name} onChange={e => setQuote({ ...quote, name: e.target.value })} />
                              : <p className="text-xl font-display font-bold text-slate-900">{quote.name || "Enterprise Proposal"}</p>
                            }
                          </Field>
                          <Field label="Operational Status">
                            {editing
                              ? <select className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-600 focus:bg-white outline-none text-sm font-semibold" value={quote.status} onChange={e => setQuote({ ...quote, status: e.target.value })}>
                                <option>Draft</option><option>Sent</option><option>Accepted</option><option>Rejected</option><option>Archived</option>
                              </select>
                              : <div className="flex items-center gap-2">
                                <div className={`w-2 h-2 rounded-full ${quote.status === "Accepted" ? "bg-emerald-500" : "bg-indigo-500"}`}></div>
                                <p className="text-sm font-bold text-slate-900 uppercase tracking-tight">{quote.status}</p>
                              </div>
                            }
                          </Field>
                        </div>

                        {!editing && quote.notes && (
                          <div className="mt-8 pt-8 border-t border-slate-50">
                            <Field label="Client Mandate & Context">
                              <p className="text-sm text-slate-600 font-medium leading-relaxed max-w-3xl italic">"{quote.notes}"</p>
                            </Field>
                          </div>
                        )}
                      </div>

                      {/* Section 02: Logistics */}
                      <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm">
                        <h3 className="text-sm font-display font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2 mb-8">
                          <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>
                          Commercial & Logistics
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                          <Field label="Client Reference">
                            {editing
                              ? <input className="w-full border border-slate-200 bg-slate-50 rounded-lg px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-indigo-600 focus:bg-white" value={quote.referenceNumber || ""} onChange={e => setQuote({ ...quote, referenceNumber: e.target.value })} />
                              : <p className="text-sm font-bold text-slate-800">{quote.referenceNumber || "—"}</p>
                            }
                          </Field>
                          <Field label="Point of Contact">
                            {editing
                              ? <div className="space-y-1.5">
                                <select
                                  className="w-full border border-slate-200 bg-slate-50 rounded-lg px-3 py-1.5 text-[10px] font-semibold focus:ring-2 focus:ring-indigo-600 focus:bg-white outline-none"
                                  value={lead && quote.contactPerson === lead.name ? "lead" : "custom"}
                                  onChange={(e) => {
                                    if (e.target.value === "lead") setQuote({ ...quote, contactPerson: lead?.name || "" });
                                    else setQuote({ ...quote, contactPerson: "" });
                                  }}
                                >
                                  <option value="lead">Primary: {lead?.name || "N/A"}</option>
                                  <option value="custom">Use Custom Contact...</option>
                                </select>
                                {(quote.contactPerson !== lead?.name || !lead) && (
                                  <input className="w-full border border-slate-200 bg-slate-50 rounded-lg px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-indigo-600 focus:bg-white outline-none" value={quote.contactPerson || ""} onChange={e => setQuote({ ...quote, contactPerson: e.target.value })} placeholder="Contact name" />
                                )}
                              </div>
                              : <p className="text-sm font-bold text-slate-800">{quote.contactPerson || "—"}</p>
                            }
                          </Field>
                          <Field label="Valid From">
                            {editing
                              ? <input type="date" className="w-full border border-slate-200 bg-slate-50 rounded-lg px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-indigo-600 focus:bg-white" value={(quote.validFrom ?? quote.valid_from) || ""} onChange={e => setQuote({ ...quote, validFrom: e.target.value })} />
                              : <p className="text-sm font-bold text-slate-800">{(quote.validFrom ?? quote.valid_from) || "—"}</p>
                            }
                          </Field>
                          <Field label="Valid To">
                            {editing
                              ? <input type="date" className="w-full border border-slate-200 bg-slate-50 rounded-lg px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-indigo-600 focus:bg-white" value={(quote.validTo ?? quote.valid_to) || ""} onChange={e => setQuote({ ...quote, validTo: e.target.value })} />
                              : <p className="text-sm font-bold text-slate-800">{(quote.validTo ?? quote.valid_to) || "—"}</p>
                            }
                          </Field>
                          <div className="col-span-1"></div>
                          <div className="col-span-3">
                            <Field label="Destination Site">
                              {editing
                                ? <div className="space-y-2">
                                  <select
                                    className="w-full border border-slate-200 bg-slate-50 rounded-lg px-3 py-1.5 text-[10px] font-semibold focus:ring-2 focus:ring-indigo-600 focus:bg-white outline-none"
                                    value={lead && quote.shippingAddress === lead.companyAddress ? "lead" : "custom"}
                                    onChange={(e) => {
                                      if (e.target.value === "lead") setQuote({ ...quote, shippingAddress: lead?.companyAddress || "" });
                                      else setQuote({ ...quote, shippingAddress: "" });
                                    }}
                                  >
                                    <option value="lead">Registered: {lead?.companyAddress ? (lead.companyAddress.substring(0, 40) + "...") : "N/A"}</option>
                                    <option value="custom">Specific Site / Custom...</option>
                                  </select>
                                  {(quote.shippingAddress !== lead?.companyAddress || !lead) && (
                                    <textarea className="w-full border border-slate-200 bg-slate-50 rounded-lg px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-indigo-600 focus:bg-white outline-none" rows={2} value={quote.shippingAddress || ""} onChange={e => setQuote({ ...quote, shippingAddress: e.target.value })} placeholder="Site address" />
                                  )}
                                </div>
                                : quote.shippingAddress ? (
                                  <p className="text-xs text-slate-500 font-semibold leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                                    {quote.shippingAddress}
                                  </p>
                                ) : <p className="text-xs text-slate-400 italic">No specific site address provided</p>
                              }
                            </Field>
                          </div>
                        </div>
                      </div>
                      <CustomFieldsEditor entityType="quotation" values={customFields} onChange={setCustomFields} />
                      <RecordActivityTimeline entityType="quotation" recordId={quote.id} />
                    </>
                  )}

                  {tab === "items" && (
                    <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm">
                      <h3 className="text-sm font-display font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2 mb-8">
                        <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>
                        Itemized Bill of Materials
                      </h3>

                      {editing ? (
                        <div className="rounded-xl border border-slate-100 p-5 bg-slate-50/30">
                          <LineItems
                            items={quote.items || []}
                            boms={boms}
                            updateItem={(i, f, v) => updateItem(i, f, v, true)}
                            addItem={() => addItem(true)}
                            removeItem={i => removeItem(i, true)}
                          />
                        </div>
                      ) : (
                        <div className="rounded-xl border border-slate-100 p-5 bg-slate-50/30">
                          <LineItems
                            items={quote.items || []}
                            boms={boms}
                            readOnly={true}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Side: Sidebar */}
                <div className="w-full lg:w-[320px] flex-shrink-0 space-y-8 lg:sticky lg:top-6 z-20">
                  {/* Client Information */}
                  <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm">
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-6">Partner Relations</h3>
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-14 h-14 rounded-lg bg-indigo-600 flex items-center justify-center text-white text-2xl font-display font-bold shadow-lg shadow-indigo-100">
                        {lead?.name?.charAt(0).toUpperCase() || "?"}
                      </div>
                      <div>
                        <p className="text-lg font-display font-bold text-slate-900 leading-none mb-1">{lead?.name || "Independent Client"}</p>
                        <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                          <Building2 size={12} className="text-slate-400" />
                          {lead?.company || "Public Inquiry"}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-4 pt-6 border-t border-slate-50">
                      <ContactRow icon={<Layers size={14} />} label="Source Campaign" value={campaign?.name || "Direct / Organic"} />
                      <ContactRow icon={<Receipt size={14} />} label="Trade Currency" value="INR (₹)" />
                    </div>
                  </div>

                  {/* Summary & Valuation */}
                  <div className="space-y-6">
                    <Summary
                      subtotal={localSubtotal}
                      taxAmount={localTaxAmount}
                      total={localTotal}
                      tax={quote.tax}
                      discount={quote.discount}
                      setTax={v => setQuote({ ...quote, tax: v })}
                      setDiscount={v => setQuote({ ...quote, discount: v })}
                      readOnly={!editing}
                    />
                  </div>
                </div>
              </div>
            ) : tab === "terms" ? (
              /* Preview tab */
              <div className="flex h-full min-h-0 divide-x divide-slate-200 bg-white rounded-xl border border-slate-200 overflow-hidden">
                {/* Left Display Controls Panel */}
                <div className="w-80 flex-shrink-0 flex flex-col bg-slate-50/50 p-5 overflow-y-auto">
                  <div className="mb-5">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Document Display Controls</h4>
                    <p className="text-[11px] text-slate-500">Configure which technical specifications are visible on the exported PDF document.</p>
                  </div>

                  <div className="space-y-5">
                    <div>
                      <h5 className="text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center justify-between">
                        <span>Characteristics / Properties</span>
                        {previewCharacteristicKeys.length > 0 && (
                          <span className="text-[9px] text-indigo-600 font-semibold lowercase">
                            {previewCharacteristicKeys.filter(k => !hiddenCharacteristics.includes(k)).length} / {previewCharacteristicKeys.length} visible
                          </span>
                        )}
                      </h5>
                      {previewCharacteristicKeys.length === 0 ? (
                        <p className="text-xs text-slate-400 italic bg-white p-3 rounded-lg border border-slate-200/60">No characteristic parameters found on the selected products.</p>
                      ) : (
                        <div className="bg-white rounded-lg border border-slate-200/60 divide-y divide-slate-100 overflow-hidden shadow-sm">
                          {previewCharacteristicKeys.map((key) => {
                            const isChecked = !hiddenCharacteristics.includes(key);
                            return (
                              <label key={key} className="flex items-start gap-3 p-3 hover:bg-slate-50 cursor-pointer transition-colors">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => {
                                    setHiddenCharacteristics(prev =>
                                      isChecked
                                        ? [...prev, key]
                                        : prev.filter(k => k !== key)
                                    );
                                  }}
                                  className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 transition-all cursor-pointer"
                                />
                                <div className="leading-tight">
                                  <span className="text-xs font-semibold text-slate-700 block">
                                    {formatCharacteristicLabel(key)}
                                  </span>
                                  <span className="text-[10px] font-mono text-slate-400 block mt-0.5">
                                    Key: {key}
                                  </span>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Preview Viewport */}
                <div
                  ref={previewViewportRef}
                  className="flex-1 bg-slate-100/70 h-full min-h-0 overflow-auto p-4 lg:p-6"
                >
                  <div className="w-full min-h-full flex items-start justify-center">
                    <div
                      ref={previewPageRef}
                    className="relative bg-white shadow-[0_30px_70px_rgba(0,0,0,0.08)] flex flex-col origin-top ring-1 ring-slate-200/50 overflow-hidden"
                    style={{
                      width: `${PREVIEW_PAGE_WIDTH}px`,
                      minHeight: `${PREVIEW_MIN_PAGE_HEIGHT}px`,
                      transform: `scale(${previewScale})`,
                      transformOrigin: "top center",
                    }}
                  >
                  <div className="absolute top-0 left-0 h-[110px] w-[74%] bg-emerald-700 rounded-br-[72px]" />
                  <div className="absolute top-[110px] left-0 h-[8px] w-[calc(74%-72px)] bg-orange-500 rounded-r-full" />
                  <div className="absolute bottom-[46px] left-0 h-[7px] w-full bg-orange-500" />
                  <div className="absolute bottom-0 left-0 right-0 h-[46px] bg-emerald-700" />

                  <div className="relative z-10 px-10 pt-4 pb-3">
                    <div className="flex items-start justify-between">
                      <div className="text-white text-[11px] leading-[18px] font-semibold tracking-wide pt-0">
                        <p className="uppercase font-bold tracking-wider">Manufacturers & Exporters</p>
                        <p className="mt-1">• PP/HDPE Woven Sack Fabric & Bags</p>
                        <p>• Multi Color Printed BOPP Laminated Woven Bags</p>
                        <p>• FIBC / Jumbo Bag</p>
                      </div>
                      <div className="w-[170px] text-center pt-2">
                        <div className="w-20 h-20 rounded-full bg-emerald-800 border-4 border-emerald-100 text-white flex items-center justify-center text-3xl font-black tracking-tight mx-auto overflow-hidden">
                          {resolvedCompanyProfile?.logoUrl ? (
                            <img src={resolvedCompanyProfile.logoUrl} alt={resolvedCompanyProfile.name || "Company Logo"} className="w-full h-full object-cover" />
                          ) : (
                            <span>{(resolvedCompanyProfile?.name || "B").trim().charAt(0).toUpperCase()}</span>
                          )}
                        </div>
                        <p className="mt-2 text-emerald-700 text-[10px] tracking-[0.28em] font-bold uppercase leading-4 break-words">
                          {resolvedCompanyProfile?.name || "BOPP PACKAGING LLP"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="relative z-10 px-10 pb-8 text-[13px] text-slate-800">
                    <div className="mt-4 space-y-0.5 leading-5">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="text-[12px] text-slate-500">Date: {fmtDate(quote.createdAt) || "Date"}</p>
                          <p className="text-xs text-slate-500 mt-1">Ref: <span className="font-mono font-bold text-slate-900">{quote.quoteNumber || "—"}</span></p>
                          <p className="text-xs text-slate-500">Version: <span className="font-mono font-bold text-slate-900">{quote.versionLabel || `v${quote.versionNumber || 1}`}</span></p>
                        </div>
                      </div>
                      <p className="mt-2">To,</p>
                      {editing ? (
                        <input
                          className="w-full border border-slate-300 rounded px-2 py-1 text-[12px] font-bold uppercase"
                          value={quote.previewClientName || lead?.company || lead?.name || ""}
                          onChange={(e) => setQuote({ ...quote, previewClientName: e.target.value })}
                          placeholder="Client Company Name"
                        />
                      ) : (
                        <p className="font-bold uppercase">{quote.previewClientName || lead?.company || lead?.name || "Client Company Name"}</p>
                      )}
                      {editing ? (
                        <textarea
                          rows={2}
                          className="w-full border border-slate-300 rounded px-2 py-1 text-[12px] font-semibold"
                          value={quote.shippingAddress || lead?.companyAddress || ""}
                          onChange={(e) => setQuote({ ...quote, shippingAddress: e.target.value })}
                          placeholder="Office Address Line 1, City, State - ZIP"
                        />
                      ) : (
                        <p className="font-semibold">{quote.shippingAddress || lead?.companyAddress || "Office Address Line 1, City, State - ZIP"}</p>
                      )}
                      {editing ? (
                        <input
                          className="w-full border border-slate-300 rounded px-2 py-1 text-[12px]"
                          value={quote.previewClientPhone || lead?.phone || ""}
                          onChange={(e) => setQuote({ ...quote, previewClientPhone: e.target.value })}
                          placeholder="Contact Number"
                        />
                      ) : (
                        <p className="text-[12px]">Phone: {quote.previewClientPhone || lead?.phone || "Contact Number"}</p>
                      )}
                      {editing ? (
                        <input
                          className="w-full border border-slate-300 rounded px-2 py-1 text-[12px]"
                          value={quote.contactPerson || lead?.name || ""}
                          onChange={(e) => setQuote({ ...quote, contactPerson: e.target.value })}
                          placeholder="Contact Person"
                        />
                      ) : (
                        <p className="text-[12px]">Kind Attn.: {quote.contactPerson || lead?.name || "Contact Person"}</p>
                      )}
                    </div>

                    <p className="mt-6 leading-5 text-[13px]">
                      This is with reference to our discussion regarding your requirement, we are pleased to submit our best offer for your approval.
                    </p>

                    <div className="mt-5 border border-slate-700" data-pdf-fit-table>
                      <table className="w-full border-collapse text-[12px]">
                        <thead>
                          <tr className="bg-slate-50">
                            <th className="border border-slate-700 px-2 py-1.5 text-center font-medium w-[30%]">DESCRIPTION</th>
                            {previewColumns.map((_, idx) => (
                              <th key={`col-head-${idx}`} className="border border-slate-700 px-2 py-1.5 text-center font-medium whitespace-nowrap">
                                OPTION {idx + 1}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="bg-slate-200">
                            <td colSpan={previewColumns.length + 1} className="border border-slate-700 px-2 py-1.5 font-bold uppercase tracking-wide">
                              Product Details
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-2 py-1 font-semibold bg-slate-50">Product Name</td>
                            {previewColumns.map((item, idx) => (
                              <td key={`name-${idx}`} className="border border-slate-700 px-2 py-1 text-center font-semibold uppercase">
                                {editing && item._sourceIndex >= 0 ? (
                                  <input
                                    className="w-full border border-slate-300 rounded px-1.5 py-1 text-[11px] text-center font-semibold uppercase"
                                    value={item.name || ""}
                                    onChange={(e) => updatePreviewItemField(item._sourceIndex, "name", e.target.value)}
                                  />
                                ) : (
                                  item.name || `Option ${idx + 1}`
                                )}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-2 py-1 font-semibold bg-slate-50">Quantity</td>
                            {previewColumns.map((item, idx) => (
                              <td key={`qty-${idx}`} className="border border-slate-700 px-2 py-1 text-center">
                                {editing && item._sourceIndex >= 0 ? (
                                  <input
                                    type="number"
                                    min="0"
                                    className="w-full border border-slate-300 rounded px-1.5 py-1 text-[11px] text-center"
                                    value={item.quantity || 0}
                                    onChange={(e) => updatePreviewItemField(item._sourceIndex, "quantity", Number(e.target.value) || 0)}
                                  />
                                ) : (
                                  item.quantity || 0
                                )}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-2 py-1 font-semibold bg-slate-50">Rate (INR)</td>
                            {previewColumns.map((item, idx) => (
                              <td key={`rate-${idx}`} className="border border-slate-700 px-2 py-1 text-center">
                                {editing && item._sourceIndex >= 0 ? (
                                  <input
                                    type="number"
                                    min="0"
                                    className="w-full border border-slate-300 rounded px-1.5 py-1 text-[11px] text-center"
                                    value={item.price || 0}
                                    onChange={(e) => updatePreviewItemField(item._sourceIndex, "price", Number(e.target.value) || 0)}
                                  />
                                ) : (
                                  fmt(item.price || 0)
                                )}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-2 py-1 font-semibold bg-slate-50">Amount</td>
                            {previewColumns.map((item, idx) => (
                              <td key={`amt-${idx}`} className="border border-slate-700 px-2 py-1 text-center font-semibold">
                                {fmt((item.quantity || 0) * (item.price || 0))}
                              </td>
                            ))}
                          </tr>

                          <tr className="bg-slate-200">
                            <td colSpan={previewColumns.length + 1} className="border border-slate-700 px-2 py-1.5 font-bold uppercase tracking-wide">
                              Technical Specifications
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-2 py-1 font-semibold bg-slate-50">Configuration / Variant</td>
                            {previewColumns.map((item, idx) => (
                              <td key={`spec-${idx}`} className="border border-slate-700 px-2 py-1 text-center">
                                {editing && item._sourceIndex >= 0 ? (
                                  <input
                                    className="w-full border border-slate-300 rounded px-1.5 py-1 text-[11px] text-center"
                                    value={item.matched_variant_code || ""}
                                    onChange={(e) => updatePreviewItemField(item._sourceIndex, "matched_variant_code", e.target.value)}
                                    placeholder="Custom Config"
                                  />
                                ) : (
                                  item.matched_variant_code || "Custom Config"
                                )}
                              </td>
                            ))}
                          </tr>
                          {previewCharacteristicKeys.length > 0 ? (
                            previewCharacteristicKeys
                              .filter((key) => !hiddenCharacteristics.includes(key))
                              .map((key) => (
                              <tr key={`char-${key}`}>
                                <td className="border border-slate-700 px-2 py-1 font-semibold bg-slate-50">{formatCharacteristicLabel(key)}</td>
                                {previewColumns.map((item, idx) => (
                                  <td key={`char-${key}-${idx}`} className="border border-slate-700 px-2 py-1 text-center">
                                    {editing && item._sourceIndex >= 0 ? (
                                      <input
                                        className="w-full border border-slate-300 rounded px-1.5 py-1 text-[11px] text-center"
                                        value={item.characteristic_selections?.[key] || ""}
                                        onChange={(e) => updatePreviewCharacteristic(item._sourceIndex, key, e.target.value)}
                                        placeholder="—"
                                      />
                                    ) : (
                                      item.characteristic_selections?.[key] || "—"
                                    )}
                                  </td>
                                ))}
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td className="border border-slate-700 px-2 py-1 font-semibold bg-slate-50">General Note</td>
                              {previewColumns.map((item, idx) => (
                                <td key={`desc-${idx}`} className="border border-slate-700 px-2 py-1 text-center">
                                  {editing && item._sourceIndex >= 0 ? (
                                    <textarea
                                      rows={2}
                                      className="w-full border border-slate-300 rounded px-1.5 py-1 text-[11px]"
                                      value={item.description || ""}
                                      onChange={(e) => updatePreviewItemField(item._sourceIndex, "description", e.target.value)}
                                    />
                                  ) : (
                                    <span className="whitespace-pre-line">{item.description || "As per approved artwork and technical parameters."}</span>
                                  )}
                                </td>
                              ))}
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-5" data-pdf-fit-table>
                      <p className="text-[13px] font-medium">TERMS & CONDITIONS:</p>
                      <table className="w-full border-collapse text-[12px] border border-slate-700 mt-1">
                        <tbody>
                          <tr>
                            <td className="border border-slate-700 px-2 py-1.5 w-[34%]">GST</td>
                            <td className="border border-slate-700 px-2 py-1.5">
                              {editing ? (
                                <div className="flex items-center gap-2">
                                  <input
                                    type="number"
                                    min="0"
                                    className="w-20 border border-slate-300 rounded px-1.5 py-1 text-[11px]"
                                    value={quote.tax || 0}
                                    onChange={(e) => setQuote({ ...quote, tax: Number(e.target.value) || 0 })}
                                  />
                                  <span>%</span>
                                  <input
                                    className="flex-1 border border-slate-300 rounded px-2 py-1 text-[11px]"
                                    value={quote.previewGstTerm || "will be levied extra on the above price."}
                                    onChange={(e) => setQuote({ ...quote, previewGstTerm: e.target.value })}
                                  />
                                </div>
                              ) : (
                                `${quote.tax || 0}% ${quote.previewGstTerm || "will be levied extra on the above price."}`
                              )}
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-2 py-1.5">Shipping</td>
                            <td className="border border-slate-700 px-2 py-1.5">
                              {editing ? (
                                <input
                                  className="w-full border border-slate-300 rounded px-2 py-1 text-[11px]"
                                  value={quote.previewShippingTerm || "Transport cost included."}
                                  onChange={(e) => setQuote({ ...quote, previewShippingTerm: e.target.value })}
                                />
                              ) : (
                                quote.previewShippingTerm || "Transport cost included."
                              )}
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-2 py-1.5">Payment</td>
                            <td className="border border-slate-700 px-2 py-1.5">
                              {editing ? (
                                <input
                                  className="w-full border border-slate-300 rounded px-2 py-1 text-[11px]"
                                  value={quote.previewPaymentTerm || "100% advance payment against confirmed order."}
                                  onChange={(e) => setQuote({ ...quote, previewPaymentTerm: e.target.value })}
                                />
                              ) : (
                                quote.previewPaymentTerm || "100% advance payment against confirmed order."
                              )}
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-2 py-1.5">Delivery Schedule</td>
                            <td className="border border-slate-700 px-2 py-1.5">
                              {editing ? (
                                <input
                                  className="w-full border border-slate-300 rounded px-2 py-1 text-[11px]"
                                  value={quote.previewDeliveryTerm || ((quote.validTo ?? quote.valid_to) ? `On or before ${fmtDate(quote.validTo ?? quote.valid_to)}` : "30-35 days after artwork confirmation.")}
                                  onChange={(e) => setQuote({ ...quote, previewDeliveryTerm: e.target.value })}
                                />
                              ) : (
                                quote.previewDeliveryTerm || ((quote.validTo ?? quote.valid_to) ? `On or before ${fmtDate(quote.validTo ?? quote.valid_to)}` : "30-35 days after artwork confirmation.")
                              )}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {editing ? (
                      <textarea
                        rows={2}
                        className="mt-6 w-full border border-slate-300 rounded px-2 py-1 text-[12px] leading-5"
                        value={quote.previewClosingNote || "We hope the above is in line with your requirement and request your confirmation to proceed further."}
                        onChange={(e) => setQuote({ ...quote, previewClosingNote: e.target.value })}
                      />
                    ) : (
                      <p className="mt-6 text-[13px] leading-5">
                        {quote.previewClosingNote || "We hope the above is in line with your requirement and request your confirmation to proceed further."}
                      </p>
                    )}

                    <div className="mt-7 space-y-1 leading-6 text-[13px]">
                      <p>Thanks & Regards,</p>
                      {editing ? (
                        <input
                          className="w-full border border-slate-300 rounded px-2 py-1 text-[12px]"
                          value={quote.previewForCompany || `For, ${resolvedCompanyProfile?.name || "BOPP Packaging LLP"}`}
                          onChange={(e) => setQuote({ ...quote, previewForCompany: e.target.value })}
                        />
                      ) : (
                        <p>{quote.previewForCompany || `For, ${resolvedCompanyProfile?.name || "BOPP Packaging LLP"}`}</p>
                      )}
                      <p className="font-semibold">{quote.contactPerson || "Authorized Signatory"}</p>
                    </div>
                  </div>

                  <div className="relative z-10 text-center px-10 pb-20 pt-3 mt-auto">
                    {editing ? (
                      <input
                        className="w-full border border-slate-300 rounded px-2 py-1 text-center text-[28px] font-bold text-emerald-700"
                        value={quote.previewFooterCompany || resolvedCompanyProfile?.name || "BOPP PACKAGING LLP"}
                        onChange={(e) => setQuote({ ...quote, previewFooterCompany: e.target.value })}
                      />
                    ) : (
                      <p className="text-emerald-700 font-extrabold text-[30px] leading-none tracking-tight">
                        {quote.previewFooterCompany || resolvedCompanyProfile?.name || "BOPP PACKAGING LLP"}
                      </p>
                    )}
                    {editing ? (
                      <input
                        className="w-full border border-slate-300 rounded px-2 py-1 text-[13px] text-slate-600 mt-2 text-center"
                        value={quote.previewFooterAddress || resolvedCompanyProfile?.address || "B-606, 6th Floor, Business Park Road, City, State - 000000"}
                        onChange={(e) => setQuote({ ...quote, previewFooterAddress: e.target.value })}
                      />
                    ) : (
                      <p className="text-[13px] text-slate-600 mt-2 leading-tight">
                        {quote.previewFooterAddress || resolvedCompanyProfile?.address || "B-606, 6th Floor, Business Park Road, City, State - 000000"}
                      </p>
                    )}
                    {editing ? (
                      <input
                        className="w-full border border-slate-300 rounded px-2 py-1 text-[13px] text-slate-600 mt-1 text-center"
                        value={footerContactValues.combined}
                        onChange={(e) => setQuote({ ...quote, previewFooterContact: e.target.value })}
                      />
                    ) : (
                      <div className="mt-2 flex items-center justify-center gap-5 text-[12px] text-emerald-700 font-medium flex-wrap">
                        {footerContactValues.phone && (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-orange-300 text-orange-500">
                              <Phone size={12} />
                            </span>
                            <span>{footerContactValues.phone}</span>
                          </span>
                        )}
                        {footerContactValues.email && (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-orange-300 text-orange-500">
                              <Mail size={12} />
                            </span>
                            <span>{footerContactValues.email}</span>
                          </span>
                        )}
                        {footerContactValues.website && (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-orange-300 text-orange-500">
                              <Globe size={12} />
                            </span>
                            <span>{footerContactValues.website}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                </div>
              </div>
            </div>
            ) : (
              /* Versions tab */
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden animate-fade-in">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 tracking-tight">Version Revisions & History</h3>
                    <p className="text-xs text-slate-500 mt-0.5 font-medium">Track revisions, author audit changes, and restore previous snapshots.</p>
                  </div>
                  {loadingVersions && (
                    <span className="text-xs text-indigo-600 font-semibold flex items-center gap-1.5 animate-pulse">
                      <svg className="animate-spin h-3.5 w-3.5" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                      Syncing versions...
                    </span>
                  )}
                </div>
                
                <div className="overflow-auto max-h-[420px] border border-slate-100 rounded-b-xl shadow-inner">
                  <table className="w-full text-left border-collapse table-fixed">
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        <th className="px-4 py-3 w-[10%]">Version</th>
                        <th className="px-4 py-3 w-[12%]">Status</th>
                        <th className="px-4 py-3 w-[15%]">Date & Time</th>
                        <th className="px-4 py-3 w-[15%]">Modified By</th>
                        <th className="px-4 py-3 w-[12%]">Valuation</th>
                        <th className="px-4 py-3 w-[16%]">Audit Change Log Summary</th>
                        <th className="px-4 py-3 text-right w-[20%]">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700">
                      {versions.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center text-slate-400 italic font-medium bg-white">
                            No version records found.
                          </td>
                        </tr>
                      ) : (
                        versions.map((v) => {
                          const isCurrent = v.status === "Current";
                          const isLoaded = v.versionNumber === quote.versionNumber;
                          return (
                            <tr key={v.id} className={`hover:bg-slate-50/50 transition-colors ${isLoaded ? "bg-indigo-50/10" : "bg-white"}`}>
                              <td className="px-4 py-3">
                                <span className="font-mono font-bold text-slate-900">{v.versionLabel}</span>
                              </td>
                              <td className="px-4 py-3">
                                {isCurrent ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-800 border border-indigo-200">
                                    Current
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-50 text-slate-400 border border-slate-200">
                                    Archived
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-slate-500 font-sans font-medium">
                                <div className="truncate" title={fmtDate(v.createdAt)}>
                                  {fmtDate(v.createdAt)}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-slate-600 font-sans font-medium">
                                <div className="truncate" title={v.createdBy}>
                                  {v.createdBy}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-slate-900 font-display">
                                <div className="truncate" title={fmt(v.total)}>
                                  {fmt(v.total)}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-slate-500 font-sans font-medium">
                                <div className="truncate" title={v.changesSummary || "Initial version created"}>
                                  {v.changesSummary || "Initial version created"}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="flex justify-end gap-1.5 flex-wrap">
                                  {isLoaded ? (
                                    <span className="text-[9px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                                      Active View
                                    </span>
                                  ) : (
                                    <button
                                      onClick={() => handleViewVersion(v.versionNumber)}
                                      className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-indigo-600 hover:bg-indigo-50 rounded border border-indigo-200 transition-colors cursor-pointer"
                                    >
                                      View
                                    </button>
                                  )}
                                  
                                  {!isCurrent && (
                                    <button
                                      onClick={() => handleRestoreVersion(v.versionNumber)}
                                      className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-600 hover:bg-emerald-50 rounded border border-emerald-200 transition-colors cursor-pointer"
                                    >
                                      Restore
                                    </button>
                                  )}
                                  
                                  {!isCurrent && (
                                    <button
                                      onClick={() => handleDeleteVersion(v.versionNumber)}
                                      className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-rose-600 hover:bg-rose-50 rounded border border-rose-200 transition-colors cursor-pointer"
                                    >
                                      Delete
                                    </button>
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
            )}
          </div>
        </div>
      </div>

        {editing && (
          <div className="px-10 py-6 border-t border-slate-100 bg-white/50 backdrop-blur-xl flex justify-end items-center flex-shrink-0">
            <div className="flex w-full gap-4">
              <button onClick={() => setEditing(false)} className="flex-1 px-6 py-4 border border-slate-200 text-slate-400 rounded-[1.25rem] text-[10px] font-black uppercase tracking-[0.2em] hover:bg-slate-50 transition-all">
                Discard Changes
              </button>
              <button onClick={handleSave} className="flex-[2] px-10 py-4 bg-indigo-600 text-white rounded-[1.25rem] text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all">
                Save Changes
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ═══════════════════════════════════════════════════════════
   COMPONENT TREE RENDERER (Optimized for High-Density)
═══════════════════════════════════════════════════════════ */
function ComponentTree({ tree, fmt, level = 0 }) {
  const [expanded, setExpanded] = useState(new Set(tree.map((_, i) => i)));

  const toggle = (idx) => {
    const next = new Set(expanded);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    setExpanded(next);
  };

  return (
    <div className={`space-y-2 ${level > 0 ? "ml-6 border-l border-slate-100 pl-4 mt-2" : ""}`}>
      {tree.map((node, i) => {
        const isExpanded = expanded.has(i);
        const hasChildren = node.children && node.children.length > 0;
        const isAssembly = node.item_type === "ASSEMBLY";

        return (
          <div key={i} className="group">
            <div className={`flex items-center justify-between py-2 rounded-xl transition-all duration-300 px-3 border ${isAssembly ? "bg-white border-slate-200 shadow-sm" : "bg-white/40 border-transparent hover:border-slate-200 hover:bg-white"}`}>
              <div className="flex items-center gap-3 flex-1 min-w-0">
                {/* Expand/Collapse Toggle */}
                <div className="w-5 flex items-center justify-center">
                  {hasChildren ? (
                    <button
                      onClick={() => toggle(i)}
                      className="p-1 hover:bg-slate-100 rounded-lg transition-colors text-slate-400 hover:text-indigo-600"
                    >
                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </button>
                  ) : <div className="w-1 h-1 rounded-full bg-slate-200" />}
                </div>

                {/* Icon */}
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shadow-sm border ${isAssembly ? "bg-orange-50 text-orange-600 border-orange-100" : "bg-blue-50 text-blue-600 border-blue-100"}`}>
                  {isAssembly ? <Layers size={14} /> : <Package size={14} />}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 py-1">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className={`text-xs whitespace-normal leading-tight ${isAssembly ? "font-black text-slate-900 tracking-tight" : "font-bold text-slate-700"}`}>
                      {node.name}
                    </span>
                    <span className={`flex-shrink-0 text-[8px] px-1.5 py-0.5 rounded font-black uppercase tracking-wider border ${isAssembly ? "bg-orange-500 text-white border-orange-400" : "bg-slate-50 text-slate-400 border-slate-200"}`}>
                      {isAssembly ? "Asy" : "Prt"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {node.code && (
                      <p className="text-[8px] font-mono font-bold text-slate-400 tracking-tight uppercase px-1 bg-slate-50 rounded border border-slate-100">
                        {node.code}
                      </p>
                    )}
                    {(node.characteristic_value || node.characteristic_code) && (
                      <span className="text-[8px] font-black text-indigo-500 uppercase tracking-widest bg-indigo-50/50 px-1 rounded">
                        {node.characteristic_value || node.characteristic_code}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Stats & Costs */}
              <div className="flex-shrink-0 flex items-center gap-4 pl-3 border-l border-slate-100">
                {/* Quantity */}
                <div className="text-right w-16">
                  <p className="text-[7px] font-black text-slate-400 uppercase tracking-widest mb-0 leading-none">Net Qty</p>
                  <p className="text-[10px] font-black text-slate-900 tabular-nums">
                    <span className="text-indigo-600 mr-0.5">×</span>{node.quantity}
                  </p>
                </div>

                {/* Value */}
                <div className="text-right w-20 hidden sm:block">
                  <p className="text-[7px] font-black text-slate-400 uppercase tracking-widest mb-0 leading-none">Cost Est.</p>
                  <p className="text-[10px] font-black text-indigo-600 tabular-nums">{fmt(node.quantity * (node.unit_cost || 0))}</p>
                </div>
              </div>
            </div>

            {/* Recursion for Children */}
            {hasChildren && isExpanded && (
              <div className="transition-all duration-300">
                <ComponentTree tree={node.children} fmt={fmt} level={level + 1} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ContactRow({ icon, label, value }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <div className="flex items-center gap-3 text-slate-400">
        {icon}
        <span className="font-semibold">{label}</span>
      </div>
      <span className="font-semibold text-slate-800">{value}</span>
    </div>
  );
}


/* ═══════════════════════════════════════════════════════════
   BOM CONFIGURATOR  (characteristics → component resolver)
═══════════════════════════════════════════════════════════ */
function BOMConfigurator({ bomId, boms, onComponentsResolved, onCancel }) {
  const [loading, setLoading] = useState(false);
  const [classData, setClassData] = useState(null);   // { characteristics, components, is_configurable }
  const [selections, setSelections] = useState({});     // { char_code: value_code }
  const [resolved, setResolved] = useState(null);   // { components, matched_variant }
  const [error, setError] = useState("");

  const bom = boms.find(b => String(b.id) === String(bomId));
  const configurableChars = useMemo(() => classData?.characteristics || [], [classData]);
  const dependencyRules = useMemo(() => classData?.dependency_rules_v2 || classData?.dependency_rules || [], [classData]);
  const mandatoryChars = configurableChars.filter(ch => ch.is_mandatory);
  const selectedMandatoryCount = mandatoryChars.filter(ch => Boolean(selections[ch.char_code])).length;
  const canResolve = !classData?.is_configurable || mandatoryChars.length === 0 || selectedMandatoryCount === mandatoryChars.length;

  const norm = (v) => String(v ?? "").trim().toUpperCase();

  const charById = useMemo(() => {
    const map = new Map();
    configurableChars.forEach((ch) => map.set(ch.char_id, ch));
    return map;
  }, [configurableChars]);

  const isRuleTriggered = useCallback((rule) => {
    if (!rule.conditions || rule.conditions.length === 0) return true;
    return rule.conditions.every((cond) => {
      const sourceCode = norm(charById.get(cond.source_characteristic_id)?.char_code);
      if (!sourceCode) return false;
      const selectedValue = norm(selections[sourceCode]);
      if (!selectedValue) return false;

      const condValues = (cond.values || []).map(norm).filter(Boolean);

      if (cond.operator === "EQUALS" || cond.operator === "IN") {
        if (condValues.length === 0) return true;
        return condValues.includes(selectedValue);
      } else if (cond.operator === "NOT_EQUALS" || cond.operator === "NOT_IN") {
        if (condValues.length === 0) return false;
        return !condValues.includes(selectedValue);
      }
      return false;
    });
  }, [charById, selections]);

  const actionsByTarget = useMemo(() => {
    const byTarget = new Map();
    dependencyRules.filter(r => r.is_active !== false).forEach(rule => {
      const triggered = isRuleTriggered(rule);
      if (!triggered) return;

      (rule.actions || []).forEach(action => {
        const targetCode = norm(charById.get(action.target_characteristic_id)?.char_code);
        if (!targetCode) return;

        if (!byTarget.has(targetCode)) {
          byTarget.set(targetCode, { allowedValues: null, hidden: false, mandatory: null, defaultValue: null });
        }
        const state = byTarget.get(targetCode);

        if (action.action_type === "RESTRICT_VALUES") {
          const allowed = new Set((action.target_values || []).map(norm).filter(Boolean));
          if (allowed.size) {
            if (state.allowedValues === null) {
              state.allowedValues = allowed;
            } else {
              state.allowedValues = new Set([...state.allowedValues].filter(v => allowed.has(v)));
            }
          }
        } else if (action.action_type === "HIDE") {
          state.hidden = true;
        } else if (action.action_type === "SHOW") {
          state.hidden = false;
        } else if (action.action_type === "MAKE_MANDATORY") {
          state.mandatory = true;
        } else if (action.action_type === "MAKE_OPTIONAL") {
          state.mandatory = false;
        } else if (action.action_type === "SET_DEFAULT") {
          if (action.target_values && action.target_values.length > 0) {
            state.defaultValue = action.target_values[0];
          }
        }
      });
    });
    return byTarget;
  }, [charById, dependencyRules, isRuleTriggered]);

  const filteredCharacteristics = useMemo(() => {
    return configurableChars.map((ch) => {
      const targetCode = norm(ch.char_code);
      const state = actionsByTarget.get(targetCode);
      if (!state) return ch;
      
      let newCh = { ...ch };
      if (state.hidden) {
        newCh.isHidden = true;
      }
      if (state.mandatory !== null) {
        newCh.is_mandatory = state.mandatory;
      }
      if (state.defaultValue !== null) {
        newCh.defaultValue = state.defaultValue;
      }
      if (state.allowedValues) {
        newCh.values = (ch.values || []).filter((v) => state.allowedValues.has(norm(v.value_code)));
      }
      return newCh;
    });
  }, [configurableChars, actionsByTarget]);

  useEffect(() => {
    if (!classData?.is_configurable) return;
    const nextSelections = { ...selections };
    let changed = false;

    filteredCharacteristics.forEach((ch) => {
      if (ch.isHidden) {
        if (nextSelections[ch.char_code]) {
          delete nextSelections[ch.char_code];
          changed = true;
        }
        return;
      }
      
      // Auto-select if there is exactly one allowed value AND it's mandatory
      if (ch.is_mandatory && ch.values && ch.values.length === 1 && nextSelections[ch.char_code] !== ch.values[0].value_code) {
        nextSelections[ch.char_code] = ch.values[0].value_code;
        changed = true;
        return;
      }

      // Apply default value if nothing is selected
      if (ch.defaultValue && !nextSelections[ch.char_code]) {
        nextSelections[ch.char_code] = ch.defaultValue;
        changed = true;
        return;
      }

      const selected = nextSelections[ch.char_code];
      if (!selected || !ch.values?.length) return;
      const stillAllowed = ch.values.some((v) => norm(v.value_code) === norm(selected));
      if (!stillAllowed) {
        delete nextSelections[ch.char_code];
        changed = true;
      }
    });

    if (changed) {
      setSelections(nextSelections);
      setResolved(null);
    }
  }, [filteredCharacteristics, classData?.is_configurable]); // eslint-disable-line react-hooks/exhaustive-deps

  const validateDependencyRules = () => {
    for (const rule of dependencyRules.filter(r => r.is_active !== false)) {
      if (!isRuleTriggered(rule)) continue;

      for (const action of (rule.actions || [])) {
        const targetCode = norm(charById.get(action.target_characteristic_id)?.char_code);
        if (!targetCode) continue;
        const targetValue = selections[targetCode];

        if (action.action_type === "RESTRICT_VALUES") {
          if (!targetValue) continue;
          const allowed = (action.target_values || []).map(norm).filter(Boolean);
          if (allowed.length > 0 && !allowed.includes(norm(targetValue))) {
            return action.message || `Invalid selection for ${targetCode}. Allowed values: ${allowed.join(", ")}`;
          }
        } else if (action.action_type === "MAKE_MANDATORY") {
          if (!targetValue) {
            return action.message || `${targetCode} is required based on your selections.`;
          }
        }
      }
    }
    return "";
  };

  // Fetch characteristics when the configurator mounts
  useEffect(() => {
    if (!bomId) return;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const r = await api.get(`${API}/boms/${bomId}/class-characteristics`);
        setClassData(r.data);

        // Pre-select defaults
        const defaults = {};
        (r.data.characteristics || []).forEach(ch => {
          const def = ch.values.find(v => v.is_default);
          if (def) defaults[ch.char_code] = def.value_code;
        });
        setSelections(defaults);
        setResolved(null);

        // If NOT configurable, just resolve immediately with all components
        if (!r.data.is_configurable || !r.data.characteristics?.length) {
          setResolved({ components: r.data.components, matched_variant: null });
        }
      } catch (e) {
        setError("Failed to load BOM class characteristics. " + (e.response?.data?.detail || e.message));
      } finally {
        setLoading(false);
      }
    })();
  }, [bomId]);

  const handleResolve = async () => {
    if (classData?.is_configurable && classData.characteristics?.length > 0) {
      const missing = mandatoryChars.filter(ch => !selections[ch.char_code]);
      if (missing.length > 0) {
        setError(`Please select values for all characteristics: ${missing.map(ch => ch.char_name).join(', ')}`);
        return;
      }
    }
    const dependencyError = validateDependencyRules();
    if (dependencyError) {
      setError(dependencyError);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const r = await api.post(`${API}/boms/resolve-components`, { bom_id: bomId, selections });
      setResolved(r.data);
    } catch (e) {
      setError("Failed to resolve components: " + (e.response?.data?.detail || e.message));
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (!resolved) return;
    onComponentsResolved({
      bom,
      components: resolved.components,
      matched_variant: resolved.matched_variant,
      selections,
    });
  };

  const handleResetSelections = () => {
    if (!classData?.is_configurable) return;
    const defaults = {};
    (classData.characteristics || []).forEach(ch => {
      const def = ch.values.find(v => v.is_default);
      if (def) defaults[ch.char_code] = def.value_code;
    });
    setSelections(defaults);
    setResolved(null);
    setError("");
  };

  if (loading && !classData) {
    return (
      <div className="flex items-center gap-3 p-5 bg-indigo-50 border border-indigo-100 rounded-lg text-indigo-600 text-sm font-medium">
        <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
        </svg>
        Loading BOM class characteristics…
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-5 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-indigo-700">BOM Configurator</p>
          <p className="text-sm font-medium text-slate-800 mt-0.5">{bom?.bom_name}</p>
        </div>
        <button onClick={onCancel} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg transition-all">
          <X size={16} />
        </button>
      </div>

      {error && (
        <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</div>
      )}

      {/* Non-configurable or no characteristics */}
      {classData && !classData.is_configurable && (
        <div className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 flex items-center gap-2">
          <AlertCircle size={13} /> This BOM has no class/characteristics. All components will be used.
        </div>
      )}

      {/* Characteristics Form */}
      {classData?.is_configurable && classData.characteristics?.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-slate-600">Enter characteristic values</p>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                Required: {selectedMandatoryCount}/{mandatoryChars.length}
              </span>
              <button
                onClick={handleResetSelections}
                className="inline-flex items-center rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Reset
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredCharacteristics.filter(ch => !ch.isHidden).map(ch => (
              <div key={ch.char_code} className="space-y-1">
                <label className="block text-xs font-semibold text-slate-600">
                  {ch.char_name}
                  {ch.is_mandatory && <span className="text-red-500 ml-0.5">*</span>}
                  {ch.unit && <span className="text-slate-400 ml-1 font-normal">({ch.unit})</span>}
                </label>
                {ch.values.length > 0 ? (
                  <select
                    value={selections[ch.char_code] || ""}
                    onChange={e => {
                      setSelections(s => ({ ...s, [ch.char_code]: e.target.value }));
                      setResolved(null);
                    }}
                    disabled={ch.is_mandatory && ch.values.length === 1}
                    className={`w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent shadow-sm ${ch.is_mandatory && ch.values.length === 1 ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white'}`}
                  >
                    {!(ch.is_mandatory && ch.values.length === 1) && <option value="">Select {ch.char_name}</option>}
                    {ch.values.map(v => (
                      <option key={v.value_code} value={v.value_code}>
                        {v.value_description}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={ch.data_type === "Number" ? "number" : "text"}
                    placeholder={`Enter ${ch.char_name}`}
                    value={selections[ch.char_code] || ""}
                    onChange={e => {
                      setSelections(s => ({ ...s, [ch.char_code]: e.target.value }));
                      setResolved(null);
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent shadow-sm"
                  />
                )}
                {actionsByTarget.get(norm(ch.char_code))?.allowedValues && ch.values.length === 0 && (
                  <p className="text-[11px] text-amber-600">
                    No valid options available for current dependency conditions.
                  </p>
                )}
              </div>
            ))}
          </div>
          <button
            onClick={handleResolve}
            disabled={loading || !canResolve}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white text-sm font-semibold rounded-lg hover:bg-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
          >
            {loading ? (
              <svg className="animate-spin h-3.5 w-3.5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
            ) : <Layers size={14} />}
            Resolve Components
          </button>
          {!canResolve && (
            <p className="text-xs text-amber-600">
              Select all mandatory characteristics to resolve components.
            </p>
          )}
        </div>
      )}

      {/* Resolved components */}
      {resolved && (
        <div className="space-y-3">
          {resolved.matched_variant && (
            <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2">
              <CheckCircle2 size={13} />
              Matched variant: <strong>{resolved.matched_variant.variant_name || resolved.matched_variant.variant_code}</strong>
            </div>
          )}
          {resolved.note && !resolved.matched_variant && (
            <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
              <AlertCircle size={13} /> {resolved.note}
            </div>
          )}

          {resolved.components.length === 0 ? (
            <div className="text-xs text-slate-500 italic text-center py-3">No components found for these selections.</div>
          ) : (
            <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm">
              <div className="bg-slate-50 border-b border-slate-100 px-6 py-3 flex items-center justify-between">
                <p className="text-xs font-medium text-slate-600 flex items-center gap-2">
                  <Layers size={12} />
                  BOM Architecture
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                    Components: {resolved.components.filter(c => c.item_type !== 'ASSEMBLY').length}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-100">
                    Assemblies: {resolved.components.filter(c => c.item_type === 'ASSEMBLY').length}
                  </span>
                </div>
              </div>
              <div className="p-6 overflow-hidden">
                <ComponentTree
                  tree={buildTree(resolved.components)}
                  fmt={(n) => `₹ ${Number(n).toLocaleString("en-IN")}`}
                />
              </div>
            </div>
          )}

          {resolved.components.some(c => c.item_type !== "ASSEMBLY") ? (
            <button
              onClick={handleApply}
              className="w-full py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-lg shadow-sm hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={15} /> Apply {resolved.components.filter(c => c.item_type !== 'ASSEMBLY').length} Components to Quotation
            </button>
          ) : (
            <div className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
              Only assembly headers were resolved. Adjust the selected characteristics until components are listed.
            </div>
          )}
        </div>
      )}
    </div>
  );
}


/* ═══════════════════════════════════════════════════════════
   LINE ITEMS  (now BOM-selection → Configurator → Apply)
═══════════════════════════════════════════════════════════ */
function LineItems({ items, updateItem, addItem, removeItem, readOnly, boms }) {
  // Track which item index is currently showing the configurator
  const [configuringIdx, setConfiguringIdx] = useState(null);
  const [pendingBomId, setPendingBomId] = useState(null);
  // Inline BOM viewer state — simple toggle, no API call needed
  // item.components already holds the resolved (user-configured) components
  const [expandedBomIdx, setExpandedBomIdx] = useState(null);

  const toggleViewBOM = (i) => {
    setExpandedBomIdx(prev => prev === i ? null : i);
  };

  // Called when user picks a BOM from the dropdown
  const handleBOMSelect = (i, unifiedId) => {
    const bom = boms.find(b => String(b.id) === String(unifiedId));
    if (!bom) {
      updateItem(i, "bom_id", "");
      updateItem(i, "name", "");
      updateItem(i, "price", 0);
      updateItem(i, "material_id", "");
      updateItem(i, "components", []);
      setConfiguringIdx(null);
      setPendingBomId(null);
      return;
    }
    updateItem(i, "bom_id", bom.id);
    updateItem(i, "name", bom.bom_name);
    updateItem(i, "price", bom.standard_cost || 0);
    updateItem(i, "material_id", bom.material_id);
    updateItem(i, "components", []);
    updateItem(i, "characteristic_selections", {});
    updateItem(i, "matched_variant_code", null);
    setConfiguringIdx(i);
    setPendingBomId(bom.id);
  };

  // Called when the BOM Configurator resolves components
  const handleComponentsResolved = (i, { components, matched_variant, selections }) => {
    updateItem(i, "components", components);
    updateItem(i, "characteristic_selections", selections);
    updateItem(i, "matched_variant_code", matched_variant?.variant_code || null);
    const totalCompCost = components.reduce((s, c) => s + (c.unit_cost || 0) * (c.quantity || 1), 0);
    if (totalCompCost > 0) updateItem(i, "price", totalCompCost);
    setConfiguringIdx(null);
    setPendingBomId(null);
  };

  return (
    <div className="space-y-4">
      {items.map((item, i) => (
        <div key={i} className="space-y-3">
          <div className="bg-slate-50 rounded-lg border border-slate-200 p-4">
            <div className="flex gap-4 items-center">
              {/* BOM selector / read-only display */}
              <div className="flex-1 min-w-0">
                {readOnly ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-3 py-2 text-sm font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg">
                      <span>{item.name}</span>
                      {item.bom_id && item.components?.length > 0 && (
                        <button
                          onClick={() => toggleViewBOM(i)}
                          className={`flex items-center gap-1 text-[10px] px-2 py-1 rounded border transition-all ml-2 font-semibold ${
                            expandedBomIdx === i
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-indigo-50 text-indigo-600 border-indigo-100 hover:bg-indigo-600 hover:text-white'
                          }`}
                        >
                          <Layers size={10} />
                          {expandedBomIdx === i ? 'Hide BOM' : 'View BOM'}
                          {expandedBomIdx === i
                            ? <ChevronDown size={9} />
                            : <ChevronRight size={9} />
                          }
                        </button>
                      )}
                    </div>
                    {item.characteristic_selections && Object.keys(item.characteristic_selections).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 px-1">
                        {Object.entries(item.characteristic_selections).map(([k, v]) => (
                          <span key={k} className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-indigo-100 text-indigo-700">
                            {k}: {v}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <select
                      value={item.bom_id || ""}
                      onChange={e => handleBOMSelect(i, e.target.value)}
                      className="w-full h-11 border border-slate-300 rounded-lg px-3 text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 bg-white shadow-sm"
                    >
                      <option value="">Select BOM *</option>
                      {boms.map(b => (
                        <option key={b.id} value={b.id}>
                          {b.bom_name} ({b.bom_number})
                        </option>
                      ))}
                    </select>
                    {item.bom_id && (!item.characteristic_selections || Object.keys(item.characteristic_selections).length === 0) && (
                      <div className="px-1">
                        <button
                          onClick={() => { setConfiguringIdx(i); setPendingBomId(item.bom_id); }}
                          className="text-xs px-3 py-1.5 rounded-md bg-indigo-600 text-white hover:bg-indigo-700 font-medium shadow-sm transition-all flex items-center gap-1.5"
                        >
                          <Layers size={10} /> Configure Characteristics
                        </button>
                      </div>
                    )}
                    {item.characteristic_selections && Object.keys(item.characteristic_selections).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 px-1">
                        {Object.entries(item.characteristic_selections).map(([k, v]) => (
                          <span key={k} className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-indigo-100 text-indigo-700">
                            {k}: {v}
                          </span>
                        ))}
                        <button
                          onClick={() => { setConfiguringIdx(i); setPendingBomId(item.bom_id); }}
                          className="text-[11px] px-2 py-0.5 rounded-full border border-indigo-200 text-indigo-600 hover:bg-indigo-50 font-medium transition-all"
                        >
                          Reconfigure
                        </button>
                      </div>
                    )}
                    {item.components?.length > 0 && (
                      <div className="border border-indigo-100 rounded-lg overflow-hidden bg-indigo-50/20 mt-4">
                        <div className="px-4 py-2 bg-indigo-50/50 border-b border-indigo-100 text-xs font-medium text-indigo-700 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2">
                            <CheckCircle2 size={12} /> Configuration Applied
                          </span>
                          <span>{item.components.filter(c => c.item_type !== "ASSEMBLY").length} Components</span>
                          {item.matched_variant_code && (
                            <span className="text-[11px] text-indigo-600 font-medium">Variant: {item.matched_variant_code}</span>
                          )}
                        </div>
                        <div className="p-4 bg-white/50">
                          <ComponentTree tree={buildTree(item.components)} fmt={(n) => `₹${Number(n).toLocaleString("en-IN")}`} />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Quantity input */}
              <div className="w-24 flex-shrink-0">
                <input
                  type="number"
                  placeholder="Qty"
                  value={item.quantity}
                  min="1"
                  disabled={readOnly}
                  onChange={e => updateItem(i, "quantity", Number(e.target.value))}
                  className="w-full h-11 border border-slate-300 rounded-lg px-3 text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 bg-white shadow-sm"
                />
              </div>

              {/* Remove button */}
              {!readOnly && (
                <button
                  onClick={() => { removeItem(i); if (configuringIdx === i) { setConfiguringIdx(null); setPendingBomId(null); } }}
                  className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all flex-shrink-0"
                >
                  <Trash2 size={18} />
                </button>
              )}
            </div>
          </div>

          {/* Inline BOM Viewer Panel (read-only, toggled by "View BOM" button) */}
          {readOnly && expandedBomIdx === i && (
            <InlineBOMViewer item={item} />
          )}

          {/* BOM Configurator panel */}
          {!readOnly && configuringIdx === i && (
            <BOMConfigurator
              bomId={pendingBomId || item.bom_id}
              boms={boms}
              onComponentsResolved={(data) => handleComponentsResolved(i, data)}
              onCancel={() => { setConfiguringIdx(null); setPendingBomId(null); }}
            />
          )}
        </div>
      ))}
      {!readOnly && (
        <button onClick={addItem}
          className="w-full py-3 border-2 border-dashed border-slate-200 rounded-lg text-slate-600 font-medium text-sm hover:border-slate-400 hover:bg-slate-50 transition-all">
          + Add Line Item
        </button>
      )}
    </div>
  );
}

/* ==========================================================
   INLINE BOM VIEWER
   Shows ONLY the resolved (user-configured) components.
   item.components is populated by the BOM configurator after
   the user selects characteristics — it already contains only
   the matched items, not the full unfiltered BOM tree.
========================================================== */
function InlineBOMViewer({ item }) {
  const fmt = (n) => `\u20B9${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const components = item.components || [];
  const totalCost  = components.reduce((s, c) => s + (c.unit_cost || 0) * (c.quantity || 1), 0);

  if (components.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 py-8 text-center">
        <Layers size={28} className="text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-medium text-slate-400">No configured components to display.</p>
      </div>
    );
  }

  // Build tree hierarchy: assembly -> children components/sub-assemblies
  const buildTree = (list) => {
    const itemMap = {};
    const roots = [];

    list.forEach(c => {
      itemMap[c.id] = { ...c, children: [] };
    });

    list.forEach(c => {
      const mapped = itemMap[c.id];
      if (c.parent_id && itemMap[c.parent_id]) {
        itemMap[c.parent_id].children.push(mapped);
      } else {
        roots.push(mapped);
      }
    });

    return roots;
  };

  const treeData = buildTree(components);

  const renderNode = (node, depth = 0) => {
    const isAssembly = node.item_type === 'ASSEMBLY';
    const extCost = (node.unit_cost || 0) * (node.quantity || 1);

    if (isAssembly) {
      return (
        <div key={node.id} className="space-y-3">
          {/* Assembly Header Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center justify-between shadow-sm relative group hover:border-slate-300 transition-all">
            <div className="flex items-center gap-3.5 min-w-0">
              <ChevronDown size={14} className="text-slate-400" />
              <div className="w-9 h-9 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shadow-sm">
                <Layers size={16} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-slate-800 text-sm">{node.material_name || node.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-orange-500 text-[8px] font-black text-white uppercase tracking-wider">ASY</span>
                </div>
                {node.code && (
                  <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded mt-1 inline-block">{node.code}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-6 text-right">
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Net Qty</p>
                <p className="text-xs font-mono font-bold text-slate-700 mt-0.5">× {node.quantity || 1} <span className="text-[10px] text-slate-400 font-normal">{node.uom || 'EA'}</span></p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Cost Est.</p>
                <p className="text-xs font-mono font-bold text-emerald-600 mt-0.5">{extCost > 0 ? fmt(extCost) : '₹0'}</p>
              </div>
            </div>
          </div>

          {/* Children container with connecting lines */}
          {node.children && node.children.length > 0 && (
            <div className="pl-9 relative ml-5 border-l border-slate-200 space-y-3 pb-1">
              {node.children.map((child) => 
                renderNode(child, depth + 1)
              )}
            </div>
          )}
        </div>
      );
    } else {
      // Component item rendering
      return (
        <div key={node.id} className="relative flex items-center pl-4 py-1">
          {/* Horizontal line connector from parent's vertical line */}
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-4 border-t border-slate-200" />
          
          <div className="bg-white border border-slate-100 rounded-xl p-3 flex items-center justify-between shadow-sm flex-1 hover:border-slate-200 transition-all">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-500 shadow-sm">
                <Package size={14} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-slate-700 text-xs">{node.material_name || node.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500 text-[8px] font-black text-white uppercase tracking-wider">PRT</span>
                </div>
                {node.code && (
                  <span className="text-[9px] font-mono text-slate-400 bg-slate-50 px-1 py-0.2 rounded mt-1 inline-block">{node.code}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-6 text-right">
              <div>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Net Qty</p>
                <p className="text-xs font-mono font-bold text-slate-600 mt-0.5">× {node.quantity || 1} <span className="text-[9px] text-slate-400 font-normal">{node.uom || 'EA'}</span></p>
              </div>
              <div>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Cost Est.</p>
                <p className="text-xs font-mono font-bold text-emerald-600 mt-0.5">{extCost > 0 ? fmt(extCost) : '₹0'}</p>
              </div>
            </div>
          </div>
        </div>
      );
    }
  };

  return (
    <div className="rounded-xl border border-indigo-100 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-indigo-600 to-indigo-700">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center">
            <Layers size={14} className="text-white" />
          </div>
          <div>
            <p className="text-xs font-black text-white uppercase tracking-widest">Configured BOM Structure</p>
            <p className="text-[10px] text-indigo-200 font-medium mt-0.5">
              Structured Assemblies & Components
            </p>
          </div>
        </div>
        {item.matched_variant_code && (
          <span className="px-2.5 py-1 bg-white/20 text-white text-[10px] font-black uppercase tracking-wider rounded-lg">
            Variant: {item.matched_variant_code}
          </span>
        )}
      </div>

      {/* Applied characteristic selections */}
      {item.characteristic_selections && Object.keys(item.characteristic_selections).length > 0 && (
        <div className="px-5 py-3 bg-indigo-50/40 border-b border-indigo-100">
          <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-2">Applied Configuration</p>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(item.characteristic_selections).map(([k, v]) => (
              <span key={k} className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-lg bg-indigo-100 text-indigo-800">
                {k}: <span className="text-indigo-600">{v}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Nested tree list */}
      <div className="px-5 py-5 space-y-4 max-h-[380px] overflow-y-auto no-scrollbar">
        <div className="space-y-4">
          {treeData.map((rootNode) => 
            renderNode(rootNode)
          )}
        </div>

        {totalCost > 0 && (
          <div className="border-t border-slate-100 pt-4 flex justify-between items-center bg-slate-50 -mx-5 -mb-5 px-5 py-3.5 sticky bottom-0">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
              Total BOM Cost
            </span>
            <span className="font-mono font-black text-emerald-700 text-base">
              {fmt(totalCost)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   SUMMARY BOX
═══════════════════════════════════════════════════════════ */
function Summary({ subtotal, taxAmount, total, tax, discount, setTax, setDiscount, readOnly }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="space-y-4">
        <div className="flex justify-between items-center text-slate-500 border-b border-slate-100 pb-4">
          <span className="text-xs font-medium">Subtotal</span>
          <span className="text-base font-semibold text-slate-800">₹ {subtotal.toLocaleString("en-IN", { minimumFractionDigits: 0 })}</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-xs font-medium text-slate-500">Tax</span>
          <div className="flex items-center gap-4">
            {readOnly
              ? <span className="text-xs font-semibold text-slate-800">{tax}%</span>
              : <div className="relative">
                <input type="number" min="0" max="100" value={tax}
                  onChange={e => setTax(Number(e.target.value))}
                  className="w-16 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-right text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">%</span>
              </div>}
            <span className="text-xs font-semibold text-slate-500">₹ {taxAmount.toLocaleString("en-IN", { minimumFractionDigits: 0 })}</span>
          </div>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-xs font-medium text-slate-500">Discount</span>
          {readOnly
            ? <span className="text-xs font-semibold text-emerald-600">- ₹ {Number(discount).toLocaleString("en-IN", { minimumFractionDigits: 0 })}</span>
            : <div className="relative">
              <input type="number" min="0" value={discount}
                onChange={e => setDiscount(Number(e.target.value))}
                className="w-24 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-right text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">₹</span>
            </div>}
        </div>
      </div>

      <div className="pt-5 border-t border-slate-200 flex items-end justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">Grand Total</span>
        <span className="text-3xl font-semibold text-slate-900">
          ₹ {total.toLocaleString("en-IN", { minimumFractionDigits: 0 })}
        </span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   SMALL SHARED UI PRIMITIVES
═══════════════════════════════════════════════════════════ */
function Field({ label, required, children }) {
  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-slate-600">
        {label}{required && <span className="text-red-500 ml-1">*</span>}
      </label>
      <div>{children}</div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-slate-600 font-medium">{label}</span>
      <span className="font-semibold text-slate-800">{value}</span>
    </div>
  );
}

function ActionBtn({ onClick, title, cls, children }) {
  return (
    <button onClick={onClick} title={title}
      className={`p-1.5 rounded-lg transition-colors ${cls}`}>
      {children}
    </button>
  );
}

function ActionChip({ icon, onClick, green, children }) {
  return (
    <button onClick={onClick}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${green
          ? "bg-emerald-100 hover:bg-emerald-200 text-emerald-700"
          : "bg-slate-100 hover:bg-slate-200 text-slate-700"
        }`}>
      {icon}{children}
    </button>
  );
}

function PagBtn({ onClick, disabled, active, children }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${active
          ? "bg-indigo-600 text-white shadow-sm"
          : "border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
        }`}>
      {children}
    </button>
  );
}

/* REFETCH COMPONENTS FROM SHARED DIRECTORY */





