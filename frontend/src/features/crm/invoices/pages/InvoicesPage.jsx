import { useEffect, useState, useMemo, useRef } from "react";
import api from "@/shared/api/httpClient.js";
import { formatCurrency, formatDate } from "@/shared/lib/formatters.js";
import { showError, showMessage, confirmAction } from "@/shared/lib/errors.js";
import { downloadElementAsPdf } from "@/shared/lib/downloads.js";
import Modal from "@/shared/ui/overlay/Modal.jsx";
import { GridTableContainer, GridTableHeader, GridTableTh, GridTableTbody, GridTableTr, GridTableTd } from "@/shared/design/EnterpriseGrid.jsx";
import {
  Receipt, CheckCircle2, Clock, XCircle,
  AlertCircle, Eye, Download, TrendingUp,
  Building2, FileText, IndianRupee,
  Hash, Calendar, Info, Phone, Mail, Globe, Trash2
} from "lucide-react";

const API = "/api";

export default function InvoicesPage() {
  const [invoices,    setInvoices]    = useState([]);
  const [leads,       setLeads]       = useState([]);
  const [quotes,      setQuotes]      = useState([]);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [detailOpen,  setDetailOpen]  = useState(false);
  const [selected,    setSelected]    = useState(null);
  const [searchTerm,  setSearchTerm]  = useState("");
  const [statusFilter,setStatusFilter]= useState("All");
  const [sortBy,      setSortBy]      = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  async function fetchAll() {
    try {
      const [iv, ld, qt, cp] = await Promise.all([
        api.get(`${API}/invoices`),
        api.get(`${API}/leads`),
        api.get(`${API}/quotations`),
        api.get(`${API}/company-profile`),
      ]);
      setInvoices(iv.data);
      setLeads(ld.data);
      setQuotes(qt.data);
      setCompanyProfile(cp.data || null);
    } catch (e) {
      console.error("Error fetching invoices:", e);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    (async () => {
      try {
        const [iv, ld, qt, cp] = await Promise.all([
          api.get(`${API}/invoices`, { signal: controller.signal }),
          api.get(`${API}/leads`, { signal: controller.signal }),
          api.get(`${API}/quotations`, { signal: controller.signal }),
          api.get(`${API}/company-profile`, { signal: controller.signal }),
        ]);

        if (active) {
          setInvoices(iv.data);
          setLeads(ld.data);
          setQuotes(qt.data);
          setCompanyProfile(cp.data || null);
        }
      } catch (e) {
        if (e.name !== 'CanceledError') {
          console.error("Error fetching invoices:", e);
        }
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  /* ─── Analytics ─────────────────────────────────── */
  const analytics = useMemo(() => {
    const total     = invoices.length;
    const paid      = invoices.filter(i => i.status === "Paid");
    const pending   = invoices.filter(i => i.status === "Pending");
    const overdue   = invoices.filter(i => i.status === "Overdue");
    const paidValue = paid.reduce((s, i) => s + (i.total || 0), 0);
    const pendingValue = pending.reduce((s, i) => s + (i.total || 0), 0);
    const totalValue = invoices.reduce((s, i) => s + (i.total || 0), 0);
    return { total, paid: paid.length, pending: pending.length, overdue: overdue.length, paidValue, pendingValue, totalValue };
  }, [invoices]);

  /* ─── Filter + Sort ──────────────────────────────── */
  const filtered = useMemo(() => {
    let f = invoices;
    if (searchTerm)
      f = f.filter(i =>
        i.invoiceNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        i.leadName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        i.quoteNumber?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    if (statusFilter !== "All") f = f.filter(i => i.status === statusFilter);
    return [...f].sort((a, b) => {
      if (sortBy === "newest")     return new Date(b.createdAt) - new Date(a.createdAt);
      if (sortBy === "oldest")     return new Date(a.createdAt) - new Date(b.createdAt);
      if (sortBy === "value-high") return (b.total || 0) - (a.total || 0);
      if (sortBy === "value-low")  return (a.total || 0) - (b.total || 0);
      return 0;
    });
  }, [invoices, searchTerm, statusFilter, sortBy]);

  const totalPages  = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated   = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  /* ─── Actions ────────────────────────────────────── */
  const markPaid = async (id) => {
    try {
      await api.patch(`${API}/invoices/${id}/status`, { status: "Paid" });
      fetchAll();
      if (selected?.id === id) setSelected(prev => ({ ...prev, status: "Paid" }));
    } catch (error) {
      showError(error, "Error updating invoice");
    }
  };

  const markOverdue = async (id) => {
    try {
      await api.patch(`${API}/invoices/${id}/status`, { status: "Overdue" });
      fetchAll();
      if (selected?.id === id) setSelected(prev => ({ ...prev, status: "Overdue" }));
    } catch (error) {
      showError(error, "Error updating invoice");
    }
  };

  const deleteInvoice = async (id) => {
    const confirmed = await confirmAction(
      "Are you sure you want to permanently delete this invoice? If it is linked to a sales order, the sales order status will revert to In Process.",
      {
        title: "Delete Invoice?",
        confirmLabel: "Delete",
        variant: "danger"
      }
    );
    if (!confirmed) return;

    try {
      await api.delete(`${API}/invoices/${id}`);
      setDetailOpen(false);
      setSelected(null);
      fetchAll();
      showMessage("Invoice deleted successfully", { type: "success" });
    } catch (error) {
      showError(error, "Error deleting invoice");
    }
  };

  const openDetail = async (inv) => {
    const fallbackQuote = quotes.find(q => q.id === inv.quotationId || q.quoteNumber === inv.quoteNumber);
    const lead  = leads.find(l => l.id === inv.leadId || l.name === inv.leadName);
    let fullQuote = fallbackQuote || null;

    if (inv.quotationId) {
      try {
        const res = await api.get(`${API}/quotations/${inv.quotationId}`);
        fullQuote = res.data || fullQuote;
      } catch {
        // Keep fallback quote data when detail fetch fails.
      }
    }

    setSelected({ ...inv, quote: fullQuote, lead });
    setDetailOpen(true);
  };

  /* ─── Helpers ────────────────────────────────────── */
  const fmt = (n) => formatCurrency(n, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const fmtDate = (d) => formatDate(d);

  const statusColor = (s) => ({
    Pending: "bg-amber-50/80 text-amber-800 border-amber-200/50 shadow-[0_1px_2px_rgba(245,158,11,0.05)]",
    Paid:    "bg-emerald-50/80 text-emerald-800 border-emerald-200/50 shadow-[0_1px_2px_rgba(16,185,129,0.05)]",
    Overdue: "bg-rose-50/80 text-rose-800 border-rose-200/50 shadow-[0_1px_2px_rgba(244,63,94,0.05)]",
  }[s] || "bg-slate-50/80 text-slate-700 border-slate-200/50");

  const statusIcon = (s) => ({
    Pending: <Clock size={11} strokeWidth={2.5} className="animate-pulse" />,
    Paid:    <CheckCircle2 size={11} strokeWidth={2.5} />,
    Overdue: <AlertCircle size={11} strokeWidth={2.5} className="animate-[bounce_1.5s_infinite]" />,
  }[s] || <XCircle size={11} strokeWidth={2.5} />);

  /* ─── Render ─────────────────────────────────────── */
  return (
    <div className="min-h-screen bg-slate-50 p-4">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <div className="mb-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight mb-0.5">Invoices</h1>
            <p className="text-slate-500 text-sm">Track payments and manage all converted quotations</p>
          </div>

          {/* Stat Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { icon: <Receipt className="text-indigo-600" />, label: "Total Invoices", value: analytics.total, sub: fmt(analytics.totalValue), badgeClass: "bg-indigo-50" },
              { icon: <CheckCircle2 className="text-emerald-600" />, label: "Paid", value: analytics.paid, sub: fmt(analytics.paidValue), badgeClass: "bg-emerald-50" },
              { icon: <Clock className="text-amber-600" />, label: "Pending", value: analytics.pending, sub: fmt(analytics.pendingValue), badgeClass: "bg-amber-50" },
              { icon: <AlertCircle className="text-red-500" />, label: "Overdue", value: analytics.overdue, sub: "requires action", badgeClass: "bg-red-50" },
            ].map(({ icon, label, value, sub, badgeClass }) => (
              <div key={label} className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 hover:shadow-md transition-shadow">
                <div className={`inline-flex p-3 rounded-lg ${badgeClass} mb-3`}>{icon}</div>
                <p className="text-2xl font-bold text-slate-900 mb-0.5">{value}</p>
                <p className="text-xs font-medium text-slate-600">{label}</p>
                <p className="text-xs text-slate-400 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2">
                <input
                  type="text" placeholder="Search by invoice #, lead, or quote number…"
                  value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                />
              </div>
              <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                className="px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white">
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Paid">Paid</option>
                <option value="Overdue">Overdue</option>
              </select>
              <select value={sortBy} onChange={e => setSortBy(e.target.value)}
                className="px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white">
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="value-high">Highest Value</option>
                <option value="value-low">Lowest Value</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <GridTableContainer>
          <GridTableHeader>
            <GridTableTh>Invoice #</GridTableTh>
            <GridTableTh>Lead / Client</GridTableTh>
            <GridTableTh>Quote Ref</GridTableTh>
            <GridTableTh>Date</GridTableTh>
            <GridTableTh className="text-right">Amount</GridTableTh>
            <GridTableTh className="text-center">Status</GridTableTh>
          </GridTableHeader>
          <GridTableTbody>
            {paginated.length === 0 ? (
              <tr>
                <td colSpan="6" className="px-6 py-16 text-center">
                  <div className="flex flex-col items-center gap-3 text-slate-400">
                    <Receipt size={36} className="opacity-30" />
                    <p className="text-sm">
                      {searchTerm || statusFilter !== "All"
                        ? "No invoices match your filters."
                        : "No invoices yet. Convert an accepted quotation to create one."}
                    </p>
                    {!searchTerm && statusFilter === "All" && (
                      <p className="text-xs text-slate-300">Go to Quotations → accept a quote → click "Convert to Invoice"</p>
                    )}
                  </div>
                </td>
              </tr>
            ) : paginated.map(inv => {
              const lead = leads.find(l => l.id === inv.leadId || l.name === inv.leadName);
              return (
                <GridTableTr key={inv.id} onClick={() => openDetail(inv)}>
                  <GridTableTd>
                    <button onClick={() => openDetail(inv)}
                      className="font-semibold text-indigo-600 hover:text-indigo-700 text-xs font-mono">
                      {inv.invoiceNumber}
                    </button>
                  </GridTableTd>
                  <GridTableTd>
                    <div className="flex items-center gap-1.5 truncate">
                      <div className="w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center text-white text-[8px] font-bold shrink-0">
                        {(inv.leadName || "?").charAt(0).toUpperCase()}
                      </div>
                      <span className="font-semibold text-slate-900 truncate" title={inv.leadName}>
                        {inv.leadName || "—"}
                      </span>
                      {lead?.company && (
                        <span className="text-[10px] text-slate-500 truncate" title={lead.company}>
                          ({lead.company})
                        </span>
                      )}
                    </div>
                  </GridTableTd>
                  <GridTableTd>
                    <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-1.5 py-0.25 rounded border border-indigo-100">
                      {inv.quoteNumber || "—"}
                    </span>
                  </GridTableTd>
                  <GridTableTd className="text-xs text-slate-500">{fmtDate(inv.createdAt)}</GridTableTd>
                  <GridTableTd className="text-right font-semibold text-slate-900 text-xs tabular-nums">{fmt(inv.total)}</GridTableTd>
                  <GridTableTd className="text-center">
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.25 text-[10px] font-semibold rounded border ${statusColor(inv.status)}`}>
                      {statusIcon(inv.status)}
                      <span>{inv.status}</span>
                    </span>
                  </GridTableTd>
                </GridTableTr>
              );
            })}
          </GridTableTbody>
        </GridTableContainer>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-6">
            <PagBtn onClick={() => setCurrentPage(p => Math.max(1, p-1))} disabled={currentPage === 1}>Previous</PagBtn>
            {Array.from({ length: totalPages }, (_, i) => (
              <PagBtn key={i} onClick={() => setCurrentPage(i+1)} active={currentPage === i+1}>{i+1}</PagBtn>
            ))}
            <PagBtn onClick={() => setCurrentPage(p => Math.min(totalPages, p+1))} disabled={currentPage === totalPages}>Next</PagBtn>
          </div>
        )}
      </div>

      {/* Invoice Detail Modal */}
      {detailOpen && selected && (
        <InvoiceModal 
          invoice={selected}
          companyProfile={companyProfile}
          onClose={() => setDetailOpen(false)}
          onMarkPaid={() => markPaid(selected.id)}
          onMarkOverdue={() => markOverdue(selected.id)}
          onDelete={() => deleteInvoice(selected.id)}
          statusColor={statusColor}
          statusIcon={statusIcon}
          fmt={fmt}
          fmtDate={fmtDate}
        />
      )}
    </div>
  );
}

/* ── Invoice Detail Modal ─────────────────────────────── */
function InvoiceModal({ invoice, companyProfile, onClose, onMarkPaid, onMarkOverdue, onDelete, statusColor, statusIcon, fmt, fmtDate }) {
  const [tab, setTab] = useState("details");
  const previewPageRef = useRef(null);
  const lead  = invoice.lead;
  const quote = invoice.quote;
  const previewMeta = quote?.previewMeta || {};

  const previewColumns = useMemo(() => {
    const allItems = (quote?.items || []).map((item, idx) => ({ ...item, _sourceIndex: idx }));
    const bomItems = allItems.filter((item) => item?.bom_id);
    const cols = bomItems.length > 0 ? bomItems : allItems;
    if (cols.length > 0) return cols;
    return [{
      name: "Standard Option",
      quantity: 0,
      price: invoice.total || 0,
      description: "Configuration details as per finalized technical discussion.",
      characteristic_selections: {},
      matched_variant_code: "Custom Config",
      _sourceIndex: -1,
    }];
  }, [quote?.items, invoice.total]);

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

  const headerCompanyName = previewMeta.previewFooterCompany || companyProfile?.name || "BOPP PACKAGING LLP";
  const headerCompanyAddress = previewMeta.previewFooterAddress || companyProfile?.address || "B-606, 6th Floor, Business Park Road, City, State - 000000";
  const headerContactValues = String(
    previewMeta.previewFooterContact
    || [companyProfile?.phone, companyProfile?.email, companyProfile?.website].filter(Boolean).join(" | ")
    || "+91 98765 43210 | sales@bopppackaging.com | www.bopppackaging.com"
  ).split("|").map((v) => v.trim()).filter(Boolean);

  const handleDownloadPreview = async () => {
    if (tab !== "preview") {
      setTab("preview");
      showMessage("Switched to Preview tab. Click download again to export the preview PDF.");
      return;
    }
    try {
      const filename = `${invoice.invoiceNumber || `Invoice_${invoice.id}`}_Preview.pdf`;
      await downloadElementAsPdf(previewPageRef.current, filename);
    } catch (error) {
      showError(error, "Error downloading preview PDF");
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={invoice.invoiceNumber}
      subtitle={`Billed to ${invoice.leadName || "Client"} • Issued ${fmtDate(invoice.createdAt)}`}
      size="xl"
      maxHeightClass="max-h-[96vh]"
      contentScrollable={false}
      contentPaddingClass="p-0"
      contentClassName="bg-slate-50/70"
      actions={
        <div className="flex gap-2">
          <button
            onClick={handleDownloadPreview}
            className="h-12 px-5 bg-white border border-slate-200 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] text-indigo-600 hover:bg-indigo-50 transition-all flex items-center gap-2 shadow-sm"
          >
            <Download size={14} strokeWidth={2.5} />
          </button>
          {invoice.status !== "Paid" && (
            <button
              onClick={onMarkPaid}
              className="h-12 px-6 bg-emerald-600 text-white rounded-lg text-[10px] font-black uppercase tracking-[0.2em] shadow-md shadow-emerald-200 hover:bg-emerald-700 transition-all flex items-center gap-2"
            >
              <CheckCircle2 size={14} strokeWidth={3} /> Mark Paid
            </button>
          )}
          {invoice.status === "Pending" && (
            <button
              onClick={onMarkOverdue}
              className="h-12 px-6 bg-white border border-red-100 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] text-red-500 hover:bg-red-50 transition-all flex items-center gap-2 shadow-sm"
            >
              <AlertCircle size={14} strokeWidth={3} /> Mark Overdue
            </button>
          )}
          <button
            onClick={onDelete}
            className="h-12 px-4 bg-rose-50 text-rose-600 border border-rose-200 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] hover:bg-rose-100 transition-all flex items-center gap-1.5"
          >
            <Trash2 size={13} /> Delete
          </button>
          <div className={`h-12 px-4 inline-flex items-center gap-1.5 rounded-lg border text-[10px] font-black uppercase tracking-[0.2em] ${statusColor(invoice.status)} bg-white shadow-sm`}>
            {statusIcon(invoice.status)}
            {invoice.status}
          </div>
        </div>
      }
    >
      <div className="flex flex-col h-full min-h-0">
        <div className="flex-1 min-h-0">
          <div className="px-8 border-b border-slate-100 flex gap-8 bg-white flex-shrink-0">
            {[
              { id: "details", label: "Invoice Details" },
              { id: "preview", label: "Document Preview" },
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

          <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50/40">
            <div className={tab === "preview" ? "h-full p-4 lg:p-5" : "h-full p-4 lg:p-8"}>
            
            {tab === "details" ? (
              <div className="max-w-6xl mx-auto p-4 lg:p-8">
                <div className="flex flex-col lg:flex-row gap-10 items-start relative">
                  <div className="flex-1 min-w-0 overflow-hidden space-y-6">
                    <div className="bg-white rounded-lg border border-slate-200 p-8 shadow-sm">
                      <div className="flex items-center justify-between mb-8">
                        <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                          <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>
                          Invoice Context
                        </h3>
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-[10px] font-black uppercase tracking-wider rounded-full border ${statusColor(invoice.status)} bg-white`}>
                          {statusIcon(invoice.status)}{invoice.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                        <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Invoice ID</p>
                          <p className="text-xl font-bold text-slate-900">{invoice.invoiceNumber}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Billing Date</p>
                          <p className="text-lg font-bold text-slate-900">{fmtDate(invoice.createdAt)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Linked Quotation</p>
                          <p className="text-base font-bold text-indigo-700">{quote?.quoteNumber || "—"}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Grand Total</p>
                          <p className="text-xl font-black text-emerald-700">{fmt(invoice.total)}</p>
                        </div>
                      </div>
                    </div>

                    {lead && (
                      <div className="bg-white rounded-lg border border-slate-200 p-8 shadow-sm">
                        <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2 mb-8">
                          <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>
                          Billing Party
                        </h3>
                        <div className="flex items-center gap-4 mb-6">
                          <div className="w-14 h-14 rounded-lg bg-indigo-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg shadow-indigo-100">
                            {lead.name?.charAt(0).toUpperCase() || "?"}
                          </div>
                          <div>
                            <p className="text-lg font-bold text-slate-900 leading-none mb-1">{lead.name || invoice.leadName || "Client"}</p>
                            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                              <Building2 size={12} className="text-slate-400" />
                              {lead.company || "Direct Customer"}
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          <div className="bg-slate-50 border border-slate-100 rounded-lg px-4 py-3">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Email</p>
                            <p className="font-semibold text-slate-700">{lead.email || "—"}</p>
                          </div>
                          <div className="bg-slate-50 border border-slate-100 rounded-lg px-4 py-3">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Phone</p>
                            <p className="font-semibold text-slate-700">{lead.phone || "—"}</p>
                          </div>
                          <div className="md:col-span-2 bg-slate-50 border border-slate-100 rounded-lg px-4 py-3">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Address</p>
                            <p className="font-semibold text-slate-700">{quote?.shippingAddress || lead.companyAddress || "Not specified"}</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {quote && (
                      <div className="bg-white rounded-lg border border-slate-200 p-8 shadow-sm">
                        <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2 mb-6">
                          <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>
                          Commercial Snapshot
                        </h3>
                        <div className="overflow-hidden rounded-lg border border-slate-200">
                          <table className="w-full text-sm">
                            <tbody className="divide-y divide-slate-100">
                              <tr className="bg-white">
                                <td className="px-4 py-3 font-medium text-slate-600">Quotation Subtotal</td>
                                <td className="px-4 py-3 text-right font-bold text-slate-900">{fmt(quote.subtotal || 0)}</td>
                              </tr>
                              <tr className="bg-slate-50/40">
                                <td className="px-4 py-3 font-medium text-slate-600">Tax ({quote.tax || 0}%)</td>
                                <td className="px-4 py-3 text-right font-bold text-slate-900">{fmt(((quote.subtotal || 0) * (quote.tax || 0)) / 100)}</td>
                              </tr>
                              <tr className="bg-white">
                                <td className="px-4 py-3 font-medium text-slate-600">Discount</td>
                                <td className="px-4 py-3 text-right font-bold text-slate-900">-{fmt(quote.discount || 0)}</td>
                              </tr>
                              <tr className="bg-emerald-50">
                                <td className="px-4 py-3 font-bold text-emerald-700">Invoice Total</td>
                                <td className="px-4 py-3 text-right font-black text-emerald-700">{fmt(invoice.total)}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="w-full lg:w-[320px] flex-shrink-0 space-y-6 lg:sticky lg:top-6 z-20">
                    <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm">
                      <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-5">Actions</h3>
                      <div className="space-y-3">
                        <button
                          onClick={handleDownloadPreview}
                          className="w-full h-12 border border-slate-200 bg-white text-slate-700 rounded-lg text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-slate-50 transition-all"
                        >
                          <Download size={14} /> Download PDF
                        </button>
                        {invoice.status !== "Paid" && (
                          <button
                            onClick={onMarkPaid}
                            className="w-full h-12 bg-emerald-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-emerald-700 transition-all shadow-md shadow-emerald-100"
                          >
                            <CheckCircle2 size={14} /> Mark as Paid
                          </button>
                        )}
                        {invoice.status === "Pending" && (
                          <button
                            onClick={onMarkOverdue}
                            className="w-full h-12 border border-red-100 bg-white text-red-500 rounded-lg text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-red-50 transition-all"
                          >
                            <AlertCircle size={14} /> Mark Overdue
                          </button>
                        )}
                        <button
                          onClick={onDelete}
                          className="w-full h-12 border border-rose-100 bg-rose-50 text-rose-600 rounded-lg text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-rose-100 transition-all"
                        >
                          <Trash2 size={14} /> Delete Invoice
                        </button>
                      </div>
                    </div>

                    <div className="bg-slate-900 rounded-lg p-6 text-white shadow-lg">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Payable Amount</p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <IndianRupee size={18} className="text-emerald-400" />
                          <p className="text-3xl font-black tracking-tight">{fmt(invoice.total).replace("₹", "")}</p>
                        </div>
                      </div>
                      {invoice.status === "Paid" ? (
                        <p className="mt-3 text-xs font-bold text-emerald-400 uppercase tracking-wider">
                          Settled on {fmtDate(invoice.updatedAt || invoice.createdAt)}
                        </p>
                      ) : (
                        <p className="mt-3 text-xs font-semibold text-slate-300">
                          Pending settlement. Keep status updated for finance visibility.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Preview tab */
              <div className="bg-slate-100/70 h-[calc(100vh-260px)] min-h-[520px] max-h-[calc(92vh-190px)] rounded-xl border border-slate-200 overflow-y-scroll overflow-x-auto p-3">
                <div className="w-full flex items-start justify-center">
                  <div ref={previewPageRef} className="relative bg-white w-[794px] min-h-[1123px] shadow-[0_24px_56px_rgba(0,0,0,0.08)] ring-1 ring-slate-200/60 overflow-hidden">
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
                            {companyProfile?.logoUrl ? (
                              <img src={companyProfile.logoUrl} alt={companyProfile.name || "Company Logo"} className="w-full h-full object-cover" />
                            ) : (
                              <span>{(companyProfile?.name || "B").trim().charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <p className="mt-2 text-emerald-700 text-[10px] tracking-[0.28em] font-bold uppercase leading-4 break-words">
                            {companyProfile?.name || "BOPP PACKAGING LLP"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="relative z-10 px-10 pb-8 text-[13px] text-slate-800">
                      <div className="mt-4 space-y-0.5 leading-5">
                        <p className="text-[12px]">{fmtDate(invoice.createdAt) || "Date"}</p>
                        <p>Invoice No: <span className="font-bold">{invoice.invoiceNumber}</span></p>
                        <p>To,</p>
                        <p className="font-bold uppercase">{previewMeta.previewClientName || lead?.company || lead?.name || invoice.leadName || "Client Company Name"}</p>
                        <p className="font-semibold">{quote?.shippingAddress || lead?.companyAddress || "Office Address Line 1, City, State - ZIP"}</p>
                        <p className="text-[12px]">Phone: {previewMeta.previewClientPhone || lead?.phone || "Contact Number"}</p>
                        <p className="text-[12px]">Kind Attn.: {quote?.contactPerson || lead?.name || "Contact Person"}</p>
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
                                  {item.name || `Option ${idx + 1}`}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="border border-slate-700 px-2 py-1 font-semibold bg-slate-50">Quantity</td>
                              {previewColumns.map((item, idx) => (
                                <td key={`qty-${idx}`} className="border border-slate-700 px-2 py-1 text-center">
                                  {item.quantity || 0}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="border border-slate-700 px-2 py-1 font-semibold bg-slate-50">Rate (INR)</td>
                              {previewColumns.map((item, idx) => (
                                <td key={`rate-${idx}`} className="border border-slate-700 px-2 py-1 text-center">
                                  {fmt(item.price || 0)}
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
                                  {item.matched_variant_code || "Custom Config"}
                                </td>
                              ))}
                            </tr>
                            {previewCharacteristicKeys.length > 0 ? (
                              previewCharacteristicKeys.map((key) => (
                                <tr key={`char-${key}`}>
                                  <td className="border border-slate-700 px-2 py-1 font-semibold bg-slate-50">{formatCharacteristicLabel(key)}</td>
                                  {previewColumns.map((item, idx) => (
                                    <td key={`char-${key}-${idx}`} className="border border-slate-700 px-2 py-1 text-center">
                                      {item.characteristic_selections?.[key] || "—"}
                                    </td>
                                  ))}
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td className="border border-slate-700 px-2 py-1 font-semibold bg-slate-50">General Note</td>
                                {previewColumns.map((item, idx) => (
                                  <td key={`desc-${idx}`} className="border border-slate-700 px-2 py-1 text-center">
                                    <span className="whitespace-pre-line">{item.description || "As per approved artwork and technical parameters."}</span>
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
                              <td className="border border-slate-700 px-2 py-1.5">{(quote?.tax || 0)}% {previewMeta.previewGstTerm || "will be levied extra on the above price."}</td>
                            </tr>
                            <tr>
                              <td className="border border-slate-700 px-2 py-1.5">Shipping</td>
                              <td className="border border-slate-700 px-2 py-1.5">{previewMeta.previewShippingTerm || "Transport cost included."}</td>
                            </tr>
                            <tr>
                              <td className="border border-slate-700 px-2 py-1.5">Payment</td>
                              <td className="border border-slate-700 px-2 py-1.5">{previewMeta.previewPaymentTerm || "100% advance payment against confirmed order."}</td>
                            </tr>
                            <tr>
                              <td className="border border-slate-700 px-2 py-1.5">Delivery Schedule</td>
                              <td className="border border-slate-700 px-2 py-1.5">{previewMeta.previewDeliveryTerm || ((quote?.validTo ?? quote?.valid_to) ? `On or before ${fmtDate(quote.validTo ?? quote.valid_to)}` : "30-35 days after artwork confirmation.")}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      <p className="mt-6 text-[13px] leading-5">
                        {previewMeta.previewClosingNote || "We hope the above is in line with your requirement and request your confirmation to proceed further."}
                      </p>

                      <div className="mt-7 space-y-1 leading-6 text-[13px]">
                        <p>Thanks & Regards,</p>
                        <p>{previewMeta.previewForCompany || `For, ${headerCompanyName}`}</p>
                        <p className="font-semibold">{quote?.contactPerson || "Authorized Signatory"}</p>
                      </div>
                    </div>

                    <div className="relative z-10 text-center px-10 pb-20 pt-3 mt-auto">
                      <p className="text-emerald-700 font-extrabold text-[30px] leading-none tracking-tight">
                        {headerCompanyName}
                      </p>
                      <p className="text-[13px] text-slate-600 mt-2 leading-tight">
                        {headerCompanyAddress}
                      </p>
                      <div className="mt-2 flex items-center justify-center gap-5 text-[12px] text-emerald-700 font-medium flex-wrap">
                        {headerContactValues[0] && (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-orange-300 text-orange-500">
                              <Phone size={12} />
                            </span>
                            <span>{headerContactValues[0]}</span>
                          </span>
                        )}
                        {headerContactValues[1] && (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-orange-300 text-orange-500">
                              <Mail size={12} />
                            </span>
                            <span>{headerContactValues[1]}</span>
                          </span>
                        )}
                        {headerContactValues[2] && (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-orange-300 text-orange-500">
                              <Globe size={12} />
                            </span>
                            <span>{headerContactValues[2]}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </Modal>
  );
}

/* ── Tiny shared primitives ─────────────────────────────── */
function ActionBtn({ onClick, title, cls, children }) {
  return (
    <button onClick={onClick} title={title}
      className={`p-1.5 rounded-lg transition-colors ${cls}`}>
      {children}
    </button>
  );
}

function PagBtn({ onClick, disabled, active, children }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
        active
          ? "bg-indigo-600 text-white shadow-lg"
          : "border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
      }`}>
      {children}
    </button>
  );
}




