import { useCallback, useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/shared/api/httpClient.js";
import { formatCurrency, formatDate } from "@/shared/lib/formatters.js";
import { confirmAction, showError, showMessage } from "@/shared/lib/errors.js";
import {
  Plus, X, Pencil, Eye, Trash2, Download,
  Send, Copy, Receipt, Building2,
  CheckCircle2, Clock, XCircle, AlertCircle, TrendingUp,
  ArrowUpRight, FileText, Layers, Package,
  ChevronRight, ChevronDown, RotateCcw, Archive
} from "lucide-react";

import Modal from "@/shared/ui/overlay/Modal.jsx";

const API = "/api";

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════ */
export default function QuotationsPage() {
  const [quotes, setQuotes] = useState([]);
  const [leads, setLeads] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [boms, setBoms] = useState([]);
  const [modal, setModal] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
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
        const [quotesRes, leadsRes, campaignsRes, bomsRes] = await Promise.allSettled([
          api.get(`${API}/quotations`, { signal: controller.signal }),
          api.get(`${API}/leads`, { signal: controller.signal }),
          api.get(`${API}/campaigns`, { signal: controller.signal }),
          api.get(`${API}/boms`, { signal: controller.signal }),
        ]);

        if (active) {
          setQuotes(quotesRes.status === "fulfilled" ? (quotesRes.value.data || []) : []);
          setLeads(leadsRes.status === "fulfilled" ? (leadsRes.value.data || []) : []);
          setCampaigns(campaignsRes.status === "fulfilled" ? (campaignsRes.value.data || []) : []);
          setBoms(bomsRes.status === "fulfilled" ? (bomsRes.value.data || []) : []);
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
      await api.post(`${API}/quotations`, { ...form, subtotal, total });
      fetchQuotes(); setModal(false); resetForm();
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
      setDetailOpen(true);
    } catch (e) { showError(e, "Error loading quote details"); }
  };

  const updateQuote = async () => {
    try {
      await api.put(`${API}/quotations/${selectedQuote.id}`, {
        ...selectedQuote, subtotal, total,
      });
      fetchQuotes(); setDetailOpen(false);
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

  const convertToInvoice = async (id) => {
    if (!(await confirmAction("Convert this accepted quote to an invoice?"))) return;
    try {
      const r = await api.post(`${API}/quotations/${id}/convert`);
      showMessage(`Invoice created: ${r.data.invoiceNumber}`); fetchQuotes();
    } catch (e) { showError(e, "Error converting to invoice"); }
  };

  const downloadPDF = (id) => window.open(`${API}/quotations/${id}/pdf`, "_blank");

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
    items: [{ name: "", description: "", quantity: 1, price: 0 }],
  });

  /* ─── UI HELPERS ─────────────────────────────────────────── */
  const getStatusIcon = (status) => ({
    Draft: <Pencil size={13} className="text-slate-600" />,
    Sent: <Send size={13} className="text-blue-600" />,
    Viewed: <Eye size={13} className="text-purple-600" />,
    Accepted: <CheckCircle2 size={13} className="text-emerald-600" />,
    Rejected: <XCircle size={13} className="text-red-600" />,
    Expired: <AlertCircle size={13} className="text-orange-600" />,
  }[status] || null);

  const getStatusColor = (status) => ({
    Draft: "bg-slate-100  text-slate-700  border-slate-200",
    Sent: "bg-blue-100   text-blue-700   border-blue-200",
    Viewed: "bg-purple-100 text-purple-700 border-purple-200",
    Accepted: "bg-emerald-100 text-emerald-700 border-emerald-200",
    Rejected: "bg-red-100    text-red-700    border-red-200",
    Expired: "bg-orange-100 text-orange-700 border-orange-200",
  }[status] || "bg-gray-100 text-gray-700");

  const fmt = (n) => formatCurrency(n, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const fmtDate = (d) => formatDate(d);

  /* ─── RENDER ─────────────────────────────────────────────── */
  return (
    <div className="min-h-screen bg-slate-50">
      {/* ── STICKY TOP BAR ────────────────────────────────────── */}
      <div className="sticky top-0 z-30 bg-slate-50/95 backdrop-blur-md px-6 pt-5 pb-4 border-b border-slate-200">
        <div className="max-w-[1600px] mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
            <div>
              <h1 className="text-2xl font-semibold text-slate-900 tracking-tight flex items-center gap-3">
                <span className="w-1.5 h-6 bg-indigo-600 rounded-full" />
                Quotation Registry
              </h1>
              <p className="text-sm text-slate-500 mt-1">Commercial proposals, configuration status, and conversion pipeline.</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setModal(true)}
                className="btn-primary inline-flex items-center gap-2"
              >
                <Plus size={15} /> New Quotation
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              { icon: <Receipt size={16} />, label: "TOTAL REGISTRY", value: analytics.total, sub: fmt(analytics.totalValue), badgeClass: "bg-indigo-50 text-indigo-600" },
              { icon: <CheckCircle2 size={16} />, label: "ACCEPTED (PO)", value: analytics.accepted, sub: fmt(analytics.acceptedValue), badgeClass: "bg-emerald-50 text-emerald-600" },
              { icon: <Clock size={16} />, label: "PENDING REVIEW", value: analytics.pending, sub: `${analytics.conversionRate.toFixed(1)}% Conv.`, badgeClass: "bg-amber-50 text-amber-600" },
              { icon: <TrendingUp size={16} />, label: "VALUATION AVG", value: fmt(analytics.avgValue), sub: "Per Quote", badgeClass: "bg-slate-100 text-slate-600" },
            ].map(({ icon, label, value, sub, badgeClass }) => (
              <div key={label} className="bg-white rounded-lg border border-slate-200 p-4 flex items-center gap-3 shadow-sm">
                <div className={`p-2 rounded-md ${badgeClass}`}>
                  {icon}
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 leading-none mb-1">{label}</p>
                  <h3 className="text-base font-semibold text-slate-900 leading-none tabular-nums truncate max-w-[180px]">{value}</h3>
                  <p className="text-xs text-slate-400 mt-1">{sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto p-6 space-y-6 pt-2">
        {/* ── FILTERS ────────────────────────────────────────── */}
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-3 grid grid-cols-1 md:grid-cols-6 gap-2">
          <div className="md:col-span-2">
            <input
              type="text" placeholder="Filter by quote # or lead..."
              value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none transition-all"
            />
          </div>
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
            <select key={idx} value={sel.value} onChange={sel.onChange}
              className="h-10 px-3 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none bg-white"
            >
              {sel.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ))}
        </div>

        {selectedQuotes.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-3 p-3 bg-indigo-50 rounded-lg border border-indigo-100">
            <span className="text-sm font-semibold text-indigo-900">{selectedQuotes.length} selected</span>
            <button onClick={() => bulkUpdateStatus("Sent")} className="text-sm px-3 py-1.5 bg-white border border-indigo-200 rounded-lg hover:bg-indigo-50 transition-colors font-medium">Mark as Sent</button>
            <button onClick={() => bulkUpdateStatus("Accepted")} className="text-sm px-3 py-1.5 bg-white border border-emerald-200 text-emerald-700 rounded-lg hover:bg-emerald-50 transition-colors font-medium">Mark as Accepted</button>
            <button onClick={bulkDelete} className="text-sm px-3 py-1.5 bg-white border border-red-200 text-red-600 rounded-lg hover:bg-red-50 transition-colors font-medium">Delete</button>
            <button onClick={() => setSelectedQuotes([])} className="text-sm text-slate-500 hover:text-slate-900 ml-auto font-medium">Clear selection</button>
          </div>
        )}

        {/* ── TABLE ──────────────────────────────────────────── */}
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="relative">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-20">
                <tr className="bg-white/95 backdrop-blur-sm border-b border-slate-200 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  <th className="px-6 py-4 w-14">
                    <input type="checkbox"
                      checked={selectedQuotes.length === paginatedQuotes.length && paginatedQuotes.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 transition-all cursor-pointer"
                    />
                  </th>
                  <th className="px-6 py-4 w-40">Invoice Identity</th>
                  <th className="px-6 py-4 w-64">Commercial Lead</th>
                  <th className="px-6 py-4 w-48">Campaign / Ref</th>
                  <th className="px-6 py-4 w-32">Date Issue</th>
                  <th className="px-6 py-4 w-40 text-right">Valuation</th>
                  <th className="px-6 py-4 w-40 text-center">Lifecycle</th>
                  <th className="px-6 py-4 w-32 text-right pr-6">Registry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedQuotes.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="px-12 py-32 text-center">
                      <div className="max-w-xs mx-auto space-y-4 opacity-40">
                        <FileText className="mx-auto text-slate-300" size={56} strokeWidth={1} />
                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Registry Data Empty</p>
                        <p className="text-xs text-slate-400 font-medium leading-relaxed">No records found matching current commercial parameters.</p>
                      </div>
                    </td>
                  </tr>
                ) : paginatedQuotes.map(q => {
                  const lead = leads.find(l => String(l.id) === String(q.leadId) || l.name === q.lead);
                  return (
                    <tr
                      key={q.id}
                      onClick={() => q.is_active && openDetail(q.id)}
                      className={`group transition-all ${q.is_active
                          ? "hover:bg-slate-50/80 cursor-pointer"
                          : "bg-slate-50/50 opacity-60 grayscale select-none"
                        }`}
                    >
                      <td className="px-6 py-3" onClick={e => e.stopPropagation()}>
                        <input type="checkbox" checked={selectedQuotes.includes(q.id)}
                          onChange={() => toggleSelectQuote(q.id)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 transition-all cursor-pointer"
                        />
                      </td>
                      <td className="px-6 py-3">
                        <span className="text-xs font-black text-indigo-600 font-mono tracking-tight group-hover:underline underline-offset-4 decoration-indigo-300">{q.quoteNumber}</span>
                      </td>
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center text-white text-[10px] font-black group-hover:scale-110 transition-transform shadow-lg shadow-slate-100">
                            {q.lead?.charAt(0).toUpperCase() || "?"}
                          </div>
                          <div className="overflow-hidden">
                            <div className="text-xs font-black text-slate-900 leading-tight truncate">{q.lead || "—"}</div>
                            {lead?.company && (
                              <div className="text-[9px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1 mt-0.5 truncate">
                                <Building2 size={9} />{lead.company}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-3">
                        {q.campaign
                          ? <span className="inline-flex px-2 py-0.5 text-[9px] font-black uppercase tracking-tight rounded bg-indigo-50 text-indigo-600 border border-indigo-100">{q.campaign}</span>
                          : <span className="text-slate-300 font-bold text-[10px] tracking-widest">—</span>}
                      </td>
                      <td className="px-6 py-3">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">{fmtDate(q.createdAt)}</span>
                      </td>
                      <td className="px-6 py-3 text-right">
                        <span className="text-[13px] font-black text-slate-900 tabular-nums tracking-tighter">{fmt(q.total)}</span>
                      </td>
                      <td className="px-6 py-3 text-center">
                        <span className={`inline-flex items-center gap-2 px-3 py-1 text-[11px] font-semibold rounded-md border shadow-sm ${getStatusColor(q.status)}`}>
                          {getStatusIcon(q.status)}{q.status}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right pr-6" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openDetail(q.id)}
                            disabled={!q.is_active}
                            className="w-7 h-7 flex items-center justify-center bg-indigo-50 text-indigo-500 hover:bg-slate-900 hover:text-white rounded-lg transition-all duration-300 disabled:opacity-30 group/btn"
                            title="View Record"
                          >
                            <Pencil size={11} strokeWidth={3} className="transition-transform group-hover/btn:scale-110" />
                          </button>

                          {q.is_active ? (
                            <button
                              onClick={() => deleteQuote(q.id, false)}
                              className="w-7 h-7 flex items-center justify-center bg-slate-50 text-slate-500 hover:bg-slate-900 hover:text-white rounded-lg transition-all duration-300 group/arc"
                              title="Archive Record"
                            >
                              <Archive size={11} strokeWidth={3} className="transition-transform group-hover/arc:scale-110" />
                            </button>
                          ) : (
                            <button
                              onClick={() => restoreQuote(q.id)}
                              className="w-7 h-7 flex items-center justify-center bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white rounded-lg transition-all duration-300 group/res"
                              title="Recover Record"
                            >
                              <RotateCcw size={11} strokeWidth={3} className="transition-transform group-hover/res:scale-110" />
                            </button>
                          )}

                          <button
                            onClick={() => deleteQuote(q.id, !q.is_active)}
                            className="w-7 h-7 flex items-center justify-center bg-rose-50 text-rose-500 hover:bg-red-600 hover:text-white rounded-lg transition-all duration-300 group/del"
                            title={q.is_active ? "Direct Delete" : "Permanent Delete"}
                          >
                            <Trash2 size={11} strokeWidth={3} className="transition-transform group-hover/del:scale-110" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── PAGINATION ─────────────────────────────────────── */}
        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-6">
            <PagBtn onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>Previous</PagBtn>
            {Array.from({ length: totalPages }, (_, i) => (
              <PagBtn key={i} onClick={() => setCurrentPage(i + 1)} active={currentPage === i + 1}>{i + 1}</PagBtn>
            ))}
            <PagBtn onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>Next</PagBtn>
          </div>
        )}
      </div>

      {/* ── CREATE MODAL ──────────────────────────────────────── */}
      {modal && (
        <CreateModal
          form={form} setForm={setForm}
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
          leads={leads} campaigns={campaigns} boms={boms}
          updateItem={updateItem} addItem={addItem} removeItem={removeItem}
          onUpdate={updateQuote} onDelete={deleteQuote}
          onDuplicate={duplicateQuote} onConvert={convertToInvoice}
          onPDF={downloadPDF}
          onClose={() => setDetailOpen(false)}
          fmt={fmt} fmtDate={fmtDate}
        />
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   CREATE MODAL
═══════════════════════════════════════════════════════════ */
function CreateModal({ form, setForm, leads, campaigns, boms, subtotal, taxAmount, total,
  updateItem, addItem, removeItem, onSubmit, onClose }) {
  const selLead = leads.find(l => String(l.id) === String(form.leadId));

  return (
    <Modal 
      isOpen={true} 
      onClose={onClose} 
      title="Create New Quotation" 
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
              <Field label="Customer Reference">
                <input type="text" value={form.referenceNumber}
                  onChange={e => setForm({ ...form, referenceNumber: e.target.value })}
                  placeholder="PO # or Inquiry Ref"
                  className="w-full h-11 border border-slate-300 rounded-lg px-3 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm"
                />
              </Field>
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
  quote, setQuote, leads, campaigns,
  updateItem, addItem, removeItem,
  onUpdate, onDelete, onDuplicate, onConvert, onPDF, onClose,
  fmt, fmtDate, boms
}) {
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState("details");

  const handleSave = async () => {
    try {
      await onUpdate();
      setEditing(false);
    } catch (err) {
      console.error("Save failed", err);
      showError(err, "Unable to save quotation edits");
    }
  };

  const lead = leads?.find(l => String(l.id) === String(quote.leadId) || l.name === quote.lead);
  const campaign = campaigns?.find(c => c.name === quote.campaign);

  const localSubtotal = useMemo(() => {
    return (quote.items || []).reduce((s, i) => s + (i.quantity || 0) * (i.price || 0), 0);
  }, [quote.items]);

  const localTaxAmount = useMemo(() => {
    return (localSubtotal * (quote.tax || 0)) / 100;
  }, [localSubtotal, quote.tax]);

  const localTotal = useMemo(() => {
    return localSubtotal + localTaxAmount - (quote.discount || 0);
  }, [localSubtotal, localTaxAmount, quote.discount]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const resolveAll = async () => {
      let changed = false;
      const updatedItems = await Promise.all((quote.items || []).map(async (it) => {
        const needsResolution = it.bom_id && (!it.components || it.components.length === 0 || tab === "bom");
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

  return (
    <Modal 
      isOpen={true} 
      onClose={onClose} 
      title={quote.quoteNumber || "Commercial Proposal"} 
      subtitle={`Operational ID: ${quote.id} • Issued ${fmtDate(quote.createdAt)}`}
      size="xl"
      actions={
        <div className="flex gap-2">
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="h-12 px-6 bg-slate-900 text-white rounded-lg text-[10px] font-black uppercase tracking-[0.2em] shadow-md shadow-slate-200 hover:bg-slate-800 transition-all flex items-center gap-3"
            >
              <Pencil size={14} strokeWidth={3} /> Modify Parameters
            </button>
          )}
          <button
            onClick={() => onPDF(quote.id)}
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
      <div className="flex flex-col">

        <div className="flex-1">

        {/* Tab Navigation */}
        {!editing && (
          <div className="px-8 border-b border-slate-100 flex gap-8 bg-white flex-shrink-0">
            {[
              { id: "details", label: "Overview & Configuration", icon: <Layers size={14} /> },
              { id: "bom", label: "Technical BOM Breakdown", icon: <Package size={14} /> },
              { id: "preview", label: "Document Preview", icon: <Eye size={14} /> }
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
        )}

        {/* Modal Body */}
        <div className="flex-1 bg-slate-50/40">
          <div className="max-w-6xl mx-auto p-4 lg:p-8">
            {tab === "details" ? (
              <div className="flex flex-col lg:flex-row gap-12 items-start relative">
                {/* Left Side: General Info & Items */}
                <div className="flex-1 min-w-0 overflow-hidden space-y-8">

                  {/* Section 01: Core Info */}
                  <div className="bg-white rounded-lg border border-slate-200 p-8 shadow-sm">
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
                  <div className="bg-white rounded-lg border border-slate-200 p-8 shadow-sm">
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

                  {/* Section 03: Items */}
                  <div className="bg-white rounded-lg border border-slate-200 p-8 shadow-sm">
                    <h3 className="text-sm font-display font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2 mb-8">
                      <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>
                      Itemized Bill of Materials
                    </h3>

                    {editing ? (
                      <div className="rounded-xl border border-slate-100 p-6 bg-slate-50/30">
                        <LineItems
                          items={quote.items || []}
                          boms={boms}
                          updateItem={(i, f, v) => updateItem(i, f, v, true)}
                          addItem={() => addItem(true)}
                          removeItem={i => removeItem(i, true)}
                        />
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {(quote.items || []).map((it, idx) => (
                          <div key={idx} className="group p-5 rounded-xl border border-slate-100 hover:border-indigo-200 transition-all bg-white hover:bg-indigo-50/10">
                            <div className="flex justify-between items-start">
                              <div className="space-y-1">
                                <h4 className="text-base font-display font-bold text-slate-900 leading-tight">{it.name}</h4>
                                <div className="flex flex-wrap gap-2 items-center">
                                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">
                                    {it.matched_variant_code ? `SKU: ${it.matched_variant_code}` : "Custom Config"}
                                  </span>
                                  {it.characteristic_selections && Object.keys(it.characteristic_selections).length > 0 && (
                                    <div className="flex gap-1">
                                      {Object.entries(it.characteristic_selections).slice(0, 3).map(([k, v]) => (
                                        <span key={k} className="text-[8px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500 font-semibold">{k}: {v}</span>
                                      ))}
                                      {Object.keys(it.characteristic_selections).length > 3 && <span className="text-[8px] text-slate-400">...</span>}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-lg font-display font-bold text-indigo-600 tracking-tight">{fmt(it.quantity * it.price)}</p>
                                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">{it.quantity} Unit(s) @ {fmt(it.price)}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Side: Sidebar */}
                <div className="w-full lg:w-[320px] flex-shrink-0 space-y-8 lg:sticky lg:top-6 z-20">
                  {/* Client Information */}
                  <div className="bg-white rounded-lg border border-slate-200 p-8 shadow-sm">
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

                    {!editing && (
                      <div className="mt-8 space-y-3">
                        {quote.status === "Accepted" && (
                          <button onClick={onConvert} className="w-full py-4 bg-emerald-600 text-white rounded-lg font-bold flex items-center justify-center gap-3 hover:bg-emerald-700 transition-all shadow-md shadow-emerald-100 group">
                            <CheckCircle2 size={18} /> Generate Final Invoice
                          </button>
                        )}
                        <div className="grid grid-cols-2 gap-3">
                          <button onClick={() => onDuplicate(quote)} className="h-14 border border-slate-200 bg-white text-slate-600 rounded-lg text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-slate-50 hover:text-slate-900 transition-all font-sans">
                            <Copy size={16} /> Duplicate
                          </button>
                          <button onClick={() => onDelete(quote.id)} className="h-14 border border-red-100 bg-white text-red-400 rounded-lg text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-red-50 hover:text-red-600 transition-all font-sans">
                            <Trash2 size={16} /> Purge
                          </button>
                        </div>
                      </div>
                    )}

                    {editing && (
                      <div className="mt-8 space-y-3">
                        <button onClick={handleSave} className="w-full py-4 bg-slate-800 text-white rounded-lg font-bold flex items-center justify-center gap-3 hover:bg-slate-900 shadow-lg shadow-slate-200 transition-all">
                          Finalize Edits
                        </button>
                        <button onClick={() => setEditing(false)} className="w-full py-4 border border-slate-200 text-slate-500 rounded-lg text-xs font-bold hover:bg-slate-50 transition-all">
                          Cancel & Discard
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : tab === "bom" ? (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="p-10 space-y-12">
                  <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm flex items-center justify-between border-b border-slate-100 pb-8 pt-2">
                    <div>
                      <h3 className="text-2xl font-display font-bold text-slate-900 tracking-tight">Technical Resolution</h3>
                      <p className="text-xs text-slate-500 font-semibold uppercase tracking-widest mt-1 italic">Compiled BOM for Production Engineering</p>
                    </div>
                    <div className="flex gap-4">
                      <div className="px-6 py-3 bg-slate-50 rounded-lg border border-slate-100 flex flex-col items-end">
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Items Resolved</p>
                        <p className="text-xl font-display font-bold text-slate-900 leading-none">{quote.items?.length || 0}</p>
                      </div>
                      <div className="px-6 py-3 bg-slate-900 rounded-lg flex flex-col items-end text-white">
                        <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Production Est.</p>
                        <p className="text-xl font-display font-bold leading-none">{fmt(localSubtotal)}</p>
                      </div>
                    </div>
                  </div>

                  {(quote.items || []).map((it, idx) => (
                    <div key={idx} className="space-y-6">
                      <div className="bg-slate-50/50 rounded-[2rem] border border-slate-100 p-8">
                        <div className="flex items-center justify-between mb-8 pb-6 border-b border-white">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-white border border-slate-100 flex items-center justify-center text-indigo-600 shadow-sm">
                              <Package size={22} />
                            </div>
                            <div>
                              <h4 className="text-lg font-display font-bold text-slate-900 leading-tight">{it.name}</h4>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5 font-mono">
                                UID: {it.material_code || "FG-GENERIC"} • {it.matched_variant_code || "BASE CONFIG"}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-10">
                            <div className="text-right">
                              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Resolution</p>
                              <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-600 rounded-md text-[9px] font-black uppercase tracking-widest border border-emerald-100">Ready</span>
                            </div>
                            <div className="h-10 w-px bg-slate-200"></div>
                            <div className="text-right">
                              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Batch Qty</p>
                              <p className="text-xl font-display font-bold text-slate-900 leading-none">{it.quantity} <span className="text-[10px] font-medium text-slate-400">UoM</span></p>
                            </div>
                          </div>
                        </div>

                        {it.components?.length > 0 ? (
                          <ComponentTree tree={buildTree(it.components)} fmt={fmt} />
                        ) : (
                          <div className="flex flex-col items-center justify-center py-20 bg-white rounded-xl border border-dashed border-slate-200">
                            <AlertCircle size={32} className="text-slate-300 mb-4" />
                            <h5 className="text-lg font-display font-bold text-slate-900 mb-1 tracking-tight">Configuration Pending</h5>
                            <p className="text-xs text-slate-400 max-w-sm text-center font-medium leading-relaxed">
                              Run the component resolution to generate technical requirements for this item.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* Preview tab */
              <div className="bg-slate-100/50 min-h-[1000px] flex justify-center p-4 lg:p-12 rounded-xl border border-slate-200 overflow-x-auto">
                <div className="bg-white w-[210mm] min-h-[297mm] shadow-[0_30px_70px_rgba(0,0,0,0.08)] p-20 flex flex-col origin-top ring-1 ring-slate-200/50">
                  <div className="flex justify-between items-start border-b-[6px] border-slate-900 pb-12 mb-12">
                    <div>
                      <h1 className="text-5xl font-display font-bold text-slate-900 tracking-tightest uppercase mb-2">Quotation</h1>
                      <p className="text-slate-400 font-bold text-xl tracking-tight font-sans">{quote.quoteNumber}</p>
                    </div>
                    <div className="text-right">
                      <div className="w-20 h-20 bg-indigo-600 rounded-xl ml-auto mb-6 flex items-center justify-center text-white text-4xl font-display font-bold shadow-md shadow-indigo-100">B</div>
                      <p className="text-2xl font-display font-bold text-slate-900 tracking-tight">BOPP Enterprise</p>
                      <p className="text-xs text-slate-500 font-bold uppercase tracking-[0.2em]">Engineering Solutions</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-20 mb-16">
                    <div className="space-y-8">
                      <div className="space-y-4">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">Client Information</p>
                        <p className="text-3xl font-display font-bold text-slate-900 tracking-tight">{lead?.name || "Valued Prospect"}</p>
                        <p className="text-lg font-semibold text-indigo-600 tracking-tight">{lead?.company}</p>
                      </div>
                      <div className="space-y-1.5 text-sm text-slate-500 font-medium leading-relaxed">
                        <p className="flex items-center gap-2"> {lead?.email}</p>
                        <p className="flex items-center gap-2"> {lead?.phone}</p>
                        <div className="pt-6 mt-6 border-t border-slate-50 text-[11px] font-semibold text-slate-400 uppercase leading-relaxed tracking-tight">
                          {lead?.companyAddress}
                        </div>
                      </div>
                    </div>
                    <div className="text-right space-y-12">
                      <div className="space-y-6">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">Logistical References</p>
                        <div className="grid grid-cols-1 gap-6">
                          <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Issue Date</p>
                            <p className="text-lg font-display font-bold text-slate-900">{fmtDate(quote.createdAt)}</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Validity Period</p>
                            <p className="text-lg font-display font-bold text-indigo-600">{(quote.validTo ?? quote.valid_to) ? fmtDate(quote.validTo ?? quote.valid_to) : "30 Days from Issue"}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b-2 border-slate-900">
                          <th className="py-6 font-bold uppercase tracking-[0.2em] text-[10px]">Technical Scope</th>
                          <th className="py-6 text-center font-bold uppercase tracking-[0.2em] text-[10px]">Qty</th>
                          <th className="py-6 text-right font-bold uppercase tracking-[0.2em] text-[10px]">Unit Rate</th>
                          <th className="py-6 text-right font-bold uppercase tracking-[0.2em] text-[10px]">Extension</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(quote.items || []).map((it, idx) => (
                          <tr key={idx}>
                            <td className="py-10">
                              <p className="font-display font-bold text-slate-900 text-xl tracking-tight mb-2 uppercase">{it.name}</p>
                              <p className="text-xs text-slate-400 leading-relaxed max-w-sm font-medium tracking-tight whitespace-pre-line">{it.description || "Fully engineered manufacturing solution based on technical specifications provided."}</p>
                            </td>
                            <td className="py-10 text-center text-lg font-bold text-slate-800 font-mono tracking-tighter">{it.quantity}</td>
                            <td className="py-10 text-right text-lg font-semibold text-slate-800">{fmt(it.price)}</td>
                            <td className="py-10 text-right text-2xl font-display font-bold text-slate-900 tracking-tight">{fmt(it.quantity * it.price)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="pt-12 border-t-[6px] border-slate-900 mt-16 flex justify-between items-start">
                    <div className="max-w-xs space-y-4">
                      <p className="text-[10px] font-display font-bold text-slate-400 uppercase tracking-widest">Standards & Commitments</p>
                      <p className="text-[9px] text-slate-400 leading-relaxed font-bold uppercase tracking-tight">
                        Subject to technical verification. All disputes subject to local jurisdiction. Standard warranty of 12 months from deployment. Logistic terms based on Incoterms 2020.
                      </p>
                    </div>
                    <div className="w-96 space-y-6">
                      <div className="space-y-4">
                        <div className="flex justify-between items-center text-xs font-bold text-slate-500 uppercase tracking-widest">
                          <span>Composite Value</span>
                          <span>{fmt(localSubtotal)}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs font-bold text-slate-500 uppercase tracking-widest">
                          <span>Statutory Levies ({quote.tax}%)</span>
                          <span>{fmt(localTaxAmount)}</span>
                        </div>
                        {quote.discount > 0 && (
                          <div className="flex justify-between items-center text-xs font-bold text-emerald-600 uppercase tracking-widest">
                            <span>Strategic Discount</span>
                            <span>-{fmt(quote.discount)}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex justify-between pt-8 border-t-2 border-slate-100 items-baseline">
                        <span className="text-xs font-black uppercase tracking-[0.3em] text-slate-400">Total</span>
                        <span className="text-5xl font-display font-bold text-indigo-600 tracking-tightest">{fmt(localTotal)}</span>
                      </div>
                    </div>
                  </div>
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
                Commit Entry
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
  const dependencyRules = useMemo(() => classData?.dependency_rules || [], [classData]);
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
    const sourceCode = norm(rule.source_characteristic_code || charById.get(rule.source_characteristic_id)?.char_code);
    if (!sourceCode) return false;
    const selectedValue = norm(selections[sourceCode]);
    if (!selectedValue) return false;
    const sourceValues = (rule.source_values || []).map(norm).filter(Boolean);
    return sourceValues.length === 0 || sourceValues.includes(selectedValue);
  }, [charById, selections]);

  const allowedValuesByTarget = useMemo(() => {
    const byTarget = new Map();
    dependencyRules
      .filter(rule => rule.rule_type === "VALUE_FILTER" && rule.is_active !== false)
      .forEach((rule) => {
        if (!isRuleTriggered(rule)) return;
        const targetCode = norm(rule.target_characteristic_code || charById.get(rule.target_characteristic_id)?.char_code);
        if (!targetCode) return;
        const allowed = new Set((rule.allowed_values || []).map(norm).filter(Boolean));
        if (!allowed.size) return;
        if (!byTarget.has(targetCode)) {
          byTarget.set(targetCode, allowed);
          return;
        }
        const current = byTarget.get(targetCode);
        const intersected = new Set([...current].filter(v => allowed.has(v)));
        byTarget.set(targetCode, intersected);
      });
    return byTarget;
  }, [charById, dependencyRules, isRuleTriggered]);

  const filteredCharacteristics = useMemo(() => {
    return configurableChars.map((ch) => {
      const targetCode = norm(ch.char_code);
      const allowed = allowedValuesByTarget.get(targetCode);
      if (!allowed || !ch.values?.length) return ch;
      const filteredValues = ch.values.filter((v) => allowed.has(norm(v.value_code)));
      return { ...ch, values: filteredValues };
    });
  }, [configurableChars, allowedValuesByTarget]);

  useEffect(() => {
    if (!classData?.is_configurable) return;
    const nextSelections = { ...selections };
    let changed = false;

    filteredCharacteristics.forEach((ch) => {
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

      const targetCode = norm(rule.target_characteristic_code || charById.get(rule.target_characteristic_id)?.char_code);
      if (!targetCode) continue;
      const targetValue = selections[targetCode];
      if (!targetValue) continue;

      if (rule.rule_type === "VALUE_FILTER") {
        const allowed = (rule.allowed_values || []).map(norm).filter(Boolean);
        if (allowed.length > 0 && !allowed.includes(norm(targetValue))) {
          return rule.message || `Invalid selection for ${targetCode}. Allowed values: ${allowed.join(", ")}`;
        }
      }

      if (rule.rule_type === "NUMERIC_CONSTRAINT") {
        const left = Number(targetValue);
        const right = Number(rule.numeric_value);
        if (Number.isNaN(left) || Number.isNaN(right)) {
          return rule.message || `${targetCode} requires a numeric value for dependency checks.`;
        }
        const op = norm(rule.numeric_operator);
        const ok = (
          (op === "LT" && left < right) ||
          (op === "LTE" && left <= right) ||
          (op === "GT" && left > right) ||
          (op === "GTE" && left >= right) ||
          (op === "EQ" && left === right)
        );
        if (!ok) {
          return rule.message || `${targetCode} must satisfy ${op} ${right}.`;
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
            {filteredCharacteristics.map(ch => (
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
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent shadow-sm"
                  >
                    <option value="">Select {ch.char_name}</option>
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
                {allowedValuesByTarget.has(norm(ch.char_code)) && ch.values.length === 0 && (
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
  const navigate = useNavigate();
  // Track which item index is currently showing the configurator
  const [configuringIdx, setConfiguringIdx] = useState(null);
  const [pendingBomId, setPendingBomId] = useState(null);

  const handleViewBOM = (bomId) => { if (bomId) navigate(`/bom/${bomId}`); };

  // Called when user picks a BOM from the dropdown
  const handleBOMSelect = (i, unifiedId) => {
    const bom = boms.find(b => String(b.id) === String(unifiedId));
    if (!bom) {
      // Clear the item
      updateItem(i, "bom_id", "");
      updateItem(i, "name", "");
      updateItem(i, "price", 0);
      updateItem(i, "material_id", "");
      updateItem(i, "components", []);
      setConfiguringIdx(null);
      setPendingBomId(null);
      return;
    }
    // Set basic BOM info immediately
    updateItem(i, "bom_id", bom.id);
    updateItem(i, "name", bom.bom_name);
    updateItem(i, "price", bom.standard_cost || 0);
    updateItem(i, "material_id", bom.material_id);
    updateItem(i, "components", []);
    updateItem(i, "characteristic_selections", {}); // Reset selections for new BOM
    updateItem(i, "matched_variant_code", null);

    // Open the configurator for this item
    setConfiguringIdx(i);
    setPendingBomId(bom.id);
  };

  // Called when the BOM Configurator resolves components
  const handleComponentsResolved = (i, { components, matched_variant, selections }) => {
    // Store resolved components on the item
    updateItem(i, "components", components);
    updateItem(i, "characteristic_selections", selections);
    updateItem(i, "matched_variant_code", matched_variant?.variant_code || null);
    // Compute price from component costs
    const totalCompCost = components.reduce((s, c) => s + (c.unit_cost || 0) * (c.quantity || 1), 0);
    if (totalCompCost > 0) updateItem(i, "price", totalCompCost);
    // Close configurator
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
                      {item.bom_id && (
                        <button
                          onClick={() => handleViewBOM(item.bom_id)}
                          className="flex items-center gap-1 text-[10px] bg-indigo-50 text-indigo-600 px-2 py-1 rounded border border-indigo-100 hover:bg-indigo-600 hover:text-white transition-all ml-2"
                        >
                          <Layers size={10} /> View BOM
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
                    {/* Show resolved components in a tree structure */}
                    {item.components?.length > 0 && (
                      <div className="border border-slate-100 rounded-xl overflow-hidden bg-white shadow-sm mt-4">
                        <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                          <Layers size={12} /> BOM Architecture Breakdown
                        </div>
                        <div className="p-4">
                          <ComponentTree tree={buildTree(item.components)} fmt={(n) => `₹${Number(n).toLocaleString("en-IN")}`} />
                        </div>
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
                    {/* If BOM is selected but no characteristics yet, show a reminder/button */}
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

                    {/* Show applied characteristic selections as chips */}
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
                    {/* Resolved components tree preview */}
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

          {/* BOM Configurator panel – shows below the selected item row */}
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

