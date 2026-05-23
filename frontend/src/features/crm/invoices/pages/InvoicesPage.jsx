import { useEffect, useState, useMemo } from "react";
import api from "@/shared/api/httpClient.js";
import { formatCurrency, formatDate } from "@/shared/lib/formatters.js";
import { showError } from "@/shared/lib/errors.js";
import {
  Receipt, CheckCircle2, Clock, XCircle,
  AlertCircle, Eye, Download, TrendingUp,
  Building2, FileText, IndianRupee,
  X, Hash, Calendar, Info
} from "lucide-react";

const API = "/api";

export default function InvoicesPage() {
  const [invoices,    setInvoices]    = useState([]);
  const [leads,       setLeads]       = useState([]);
  const [quotes,      setQuotes]      = useState([]);
  const [detailOpen,  setDetailOpen]  = useState(false);
  const [selected,    setSelected]    = useState(null);
  const [searchTerm,  setSearchTerm]  = useState("");
  const [statusFilter,setStatusFilter]= useState("All");
  const [sortBy,      setSortBy]      = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  async function fetchAll() {
    try {
      const [iv, ld, qt] = await Promise.all([
        api.get(`${API}/invoices`),
        api.get(`${API}/leads`),
        api.get(`${API}/quotations`),
      ]);
      setInvoices(iv.data);
      setLeads(ld.data);
      setQuotes(qt.data);
    } catch (e) {
      console.error("Error fetching invoices:", e);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    (async () => {
      try {
        const [iv, ld, qt] = await Promise.all([
          api.get(`${API}/invoices`, { signal: controller.signal }),
          api.get(`${API}/leads`, { signal: controller.signal }),
          api.get(`${API}/quotations`, { signal: controller.signal }),
        ]);

        if (active) {
          setInvoices(iv.data);
          setLeads(ld.data);
          setQuotes(qt.data);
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

  const downloadPDF = (id) =>
    window.open(`${API}/invoices/${id}/pdf`, "_blank");

  const openDetail = (inv) => {
    const quote = quotes.find(q => q.id === inv.quotationId || q.quoteNumber === inv.quoteNumber);
    const lead  = leads.find(l => l.id === inv.leadId || l.name === inv.leadName);
    setSelected({ ...inv, quote, lead });
    setDetailOpen(true);
  };

  /* ─── Helpers ────────────────────────────────────── */
  const fmt = (n) => formatCurrency(n, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const fmtDate = (d) => formatDate(d);

  const statusColor = (s) => ({
    Pending: "bg-amber-100 text-amber-700 border-amber-200",
    Paid:    "bg-emerald-100 text-emerald-700 border-emerald-200",
    Overdue: "bg-red-100 text-red-700 border-red-200",
  }[s] || "bg-slate-100 text-slate-600 border-slate-200");

  const statusIcon = (s) => ({
    Pending: <Clock size={13} />,
    Paid:    <CheckCircle2 size={13} />,
    Overdue: <AlertCircle size={13} />,
  }[s] || <XCircle size={13} />);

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
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Lead / Client</th>
                <th className="px-4 py-3">Quote Ref</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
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
                  <tr key={inv.id} 
                    onClick={() => openDetail(inv)}
                    className="hover:bg-slate-50 transition-colors group cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <button onClick={() => openDetail(inv)}
                        className="font-semibold text-indigo-600 hover:text-indigo-700 text-sm">
                        {inv.invoiceNumber}
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {(inv.leadName || "?").charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900 text-sm">{inv.leadName || "—"}</p>
                          {lead?.company && (
                            <p className="text-xs text-slate-400 flex items-center gap-1">
                              <Building2 size={10} />{lead.company}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-xs font-medium bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg">
                        {inv.quoteNumber || "—"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500">{fmtDate(inv.createdAt)}</td>
                    <td className="px-6 py-4 font-bold text-slate-900 text-sm">{fmt(inv.total)}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full border ${statusColor(inv.status)}`}>
                        {statusIcon(inv.status)}{inv.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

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
          onClose={() => setDetailOpen(false)}
          onMarkPaid={() => markPaid(selected.id)}
          onMarkOverdue={() => markOverdue(selected.id)}
          onPDF={() => downloadPDF(selected.id)}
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
function InvoiceModal({ invoice, onClose, onMarkPaid, onMarkOverdue, onPDF, statusColor, statusIcon, fmt, fmtDate }) {
  const [tab, setTab] = useState("details");
  const lead  = invoice.lead;
  const quote = invoice.quote;

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[110] p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl shadow-lg overflow-hidden max-h-[95vh] flex flex-col scale-in-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 to-white flex-shrink-0">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h2 className="text-2xl font-bold text-slate-900">{invoice.invoiceNumber}</h2>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full border ${statusColor(invoice.status)} bg-white shadow-sm`}>
                {statusIcon(invoice.status)}{invoice.status}
              </span>
            </div>
            <p className="text-sm text-slate-500 font-medium">Billed to {invoice.leadName}</p>
          </div>
          <button onClick={onClose}
            className="h-10 w-10 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 transition-all">
            <X size={20} />
          </button>
        </div>

        {/* Tabs Bar */}
        <div className="px-8 border-b border-slate-100 flex gap-8 bg-white flex-shrink-0">
          {["details", "preview"].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`py-4 text-xs font-bold uppercase tracking-widest border-b-2 transition-all ${
                tab === t
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-400 hover:text-slate-600"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/30">
          <div className="max-w-3xl mx-auto space-y-6">
            
            {tab === "details" ? (
              <div className="space-y-6">
                {/* Action buttons */}
                <div className="flex flex-wrap gap-2 pb-2">
                  <button onClick={onPDF}
                    className="flex items-center gap-2 px-6 py-3 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-sm font-bold shadow-sm transition-all hover:scale-[1.02]">
                    <Download size={16} /> Download PDF
                  </button>
                  {invoice.status !== "Paid" && (
                    <button onClick={onMarkPaid}
                      className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-lg text-sm font-bold shadow-lg shadow-emerald-100 transition-all hover:scale-[1.02]">
                      <CheckCircle2 size={16} /> Mark as Paid
                    </button>
                  )}
                  {invoice.status === "Pending" && (
                    <button onClick={onMarkOverdue}
                      className="flex items-center gap-2 px-6 py-3 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-sm font-bold transition-all">
                      <AlertCircle size={16} /> Mark Overdue
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Client Info */}
                  {lead && (
                    <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Client Information</p>
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-indigo-100 flex-shrink-0">
                          {lead.name?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 text-lg leading-tight">{lead.name}</p>
                          {lead.company && <p className="text-sm text-slate-500 flex items-center gap-1 mt-1 font-medium"><Building2 size={14} />{lead.company}</p>}
                          {lead.email && <p className="text-xs text-slate-400 mt-1 font-medium">{lead.email}</p>}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Quote Reference */}
                  {quote && (
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-6 shadow-sm border-dashed">
                      <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-6">Source Quotation</p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-indigo-100 rounded-xl text-indigo-600">
                            <FileText size={20} />
                          </div>
                          <div>
                            <p className="font-bold text-indigo-700">{quote.quoteNumber}</p>
                            <p className="text-[10px] text-indigo-400 font-bold uppercase">Linked Doc</p>
                          </div>
                        </div>
                        <span className="text-sm font-black text-indigo-700 font-mono tracking-tighter">{fmt(quote.total)}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Invoice Details Table */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Billing Metadata</p>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {[
                      { label: "Invoice ID", value: invoice.invoiceNumber, icon: <Hash size={14} /> },
                      { label: "Billing Date",   value: fmtDate(invoice.createdAt), icon: <Calendar size={14} /> },
                      { label: "Current Status", value: (
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-[10px] font-black uppercase tracking-wider rounded-full border ${statusColor(invoice.status)} bg-white`}>
                          {invoice.status}
                        </span>
                      ), icon: <Info size={14} /> },
                    ].map(({ label, value, icon }) => (
                      <div key={label} className="flex items-center justify-between px-6 py-4 hover:bg-slate-50/30 transition-colors">
                        <div className="flex items-center gap-2 text-slate-500 font-medium text-sm">
                          {icon}
                          <span>{label}</span>
                        </div>
                        <div className="text-sm font-bold text-slate-900">{value}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Final Amount */}
                <div className="bg-indigo-600 rounded-xl p-8 shadow-md shadow-indigo-100 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest opacity-60 mb-1">Grand Total</p>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold opacity-80">INR</span>
                        <span className="text-4xl font-black tracking-tighter">{fmt(invoice.total).replace("₹", "")}</span>
                      </div>
                    </div>
                    <div className="w-16 h-16 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center">
                      <IndianRupee size={32} />
                    </div>
                  </div>
                </div>

                {invoice.status === "Paid" && (
                  <div className="bg-emerald-50 rounded-lg p-4 flex items-center gap-3 text-emerald-700 font-bold text-xs uppercase tracking-widest border border-emerald-100">
                    <CheckCircle2 size={18} />
                    Full payment settled on {fmtDate(invoice.updatedAt || invoice.createdAt)}
                  </div>
                )}
              </div>
            ) : (
              /* Preview tab */
              <div className="bg-white rounded-xl p-12 shadow-inner border border-slate-100 min-h-[600px]">
                <div className="max-w-2xl mx-auto space-y-12">
                   <div className="flex justify-between items-start border-b-2 border-slate-900 pb-8">
                      <div>
                        <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase mb-1">Tax Invoice</h1>
                        <p className="text-slate-400 font-bold text-sm tracking-widest">{invoice.invoiceNumber}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-black text-indigo-600">BOPP CRM</p>
                        <p className="text-xs text-slate-500 font-bold uppercase tracking-tighter">Premium Enterprise Solution</p>
                      </div>
                   </div>

                   <div className="grid grid-cols-2 gap-12">
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Customer Details</p>
                        <p className="text-xl font-bold text-slate-900">{invoice.leadName}</p>
                        {lead?.company && <p className="text-sm text-slate-500 mt-1">{lead.company}</p>}
                        {lead?.email && <p className="text-sm text-slate-500">{lead.email}</p>}
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Invoice Dates</p>
                        <p className="text-sm font-bold text-slate-900">Issued: {fmtDate(invoice.createdAt)}</p>
                        <p className="text-sm text-slate-500">Terms: Due on Receipt</p>
                      </div>
                   </div>

                   <div className="pt-12">
                      <div className="flex justify-between items-center py-6 border-b-2 border-slate-900 mb-8">
                        <p className="text-sm font-black text-slate-900 uppercase">Description of Services</p>
                        <p className="text-sm font-black text-slate-900 uppercase">Amount (INR)</p>
                      </div>
                      <div className="flex justify-between items-center py-4">
                        <p className="font-bold text-slate-900">Total Contract Value as per {quote?.quoteNumber || "Quotation"}</p>
                        <p className="font-black text-slate-900 text-xl">{fmt(invoice.total)}</p>
                      </div>
                   </div>

                   <div className="pt-24 flex justify-between items-end border-t border-slate-100">
                      <div>
                        <p className="text-xs font-bold text-slate-400 italic">This is a computer generated document.</p>
                        <p className="text-xs font-bold text-slate-400 italic">No signature is required.</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Grand Total Paid</p>
                        <p className="text-3xl font-black text-indigo-600">{fmt(invoice.total)}</p>
                      </div>
                   </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes scaleIn { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .scale-in-center { animation: scaleIn 0.2s cubic-bezier(0.16, 1, 0.3, 1); }
      `}} />
    </div>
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
