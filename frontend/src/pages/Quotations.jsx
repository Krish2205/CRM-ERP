import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { bomService } from "../services/bomService";
import {
  Plus, X, Pencil, Eye, Trash2, Download,
  Send, Copy, Receipt, Building2,
  CheckCircle2, Clock, XCircle, AlertCircle, TrendingUp,
  ArrowUpRight, FileText, Layers
} from "lucide-react";

const API = "http://localhost:8000/api";

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════ */
export default function Quotations() {
  const [quotes, setQuotes]           = useState([]);
  const [leads, setLeads]             = useState([]);
  const [campaigns, setCampaigns]     = useState([]);
  const [boms, setBoms]               = useState([]);
  const [modal, setModal]             = useState(false);
  const [detailOpen, setDetailOpen]   = useState(false);
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [searchTerm, setSearchTerm]   = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [leadFilter, setLeadFilter]   = useState("All");
  const [selectedQuotes, setSelectedQuotes] = useState([]);
  const [sortBy, setSortBy]           = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const [form, setForm] = useState({
    leadId: "", campaignId: "", tax: 18, discount: 0,
    validUntil: "", notes: "",
    items: [{ name: "", description: "", quantity: 1, price: 0 }],
  });

  useEffect(() => {
    fetchQuotes();
    fetchLeads();
    fetchCampaigns();
    fetchBOMs();
  }, []);

  const fetchQuotes = async () => {
    try { const r = await axios.get(`${API}/quotations`); setQuotes(r.data); }
    catch (e) { console.error(e); }
  };
  const fetchLeads = async () => {
    try { const r = await axios.get(`${API}/leads`); setLeads(r.data); }
    catch (e) { console.error(e); }
  };
  const fetchCampaigns = async () => {
    try { const r = await axios.get(`${API}/campaigns`); setCampaigns(r.data); }
    catch (e) { console.error(e); }
  };
  const fetchBOMs = async () => {
    try { 
      const r = await axios.get(`${API}/boms`);
      setBoms(r.data); 
    }
    catch (e) { console.error(e); }
  };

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
    const totalValue    = quotes.reduce((s, q) => s + (q.total || 0), 0);
    const accepted      = quotes.filter(q => q.status === "Accepted");
    const acceptedValue = accepted.reduce((s, q) => s + (q.total || 0), 0);
    const pending       = quotes.filter(q => ["Draft","Sent","Viewed"].includes(q.status));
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
    if (leadFilter   !== "All") f = f.filter(q => q.lead   === leadFilter);
    return [...f].sort((a, b) => {
      if (sortBy === "newest")     return new Date(b.createdAt) - new Date(a.createdAt);
      if (sortBy === "oldest")     return new Date(a.createdAt) - new Date(b.createdAt);
      if (sortBy === "value-high") return (b.total || 0) - (a.total || 0);
      if (sortBy === "value-low")  return (a.total || 0) - (b.total || 0);
      return 0;
    });
  }, [quotes, searchTerm, statusFilter, leadFilter, sortBy]);

  const totalPages     = Math.ceil(filteredQuotes.length / ITEMS_PER_PAGE);
  const paginatedQuotes = filteredQuotes.slice(
    (currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE
  );

  /* ─── CRUD ───────────────────────────────────────────────── */
  const createQuote = async () => {
    if (!form.leadId) { alert("Please select a lead"); return; }
    if (form.items.some(i => !i.name || i.quantity <= 0 || i.price < 0)) {
      alert("Please fill all item details correctly"); return;
    }
    try {
      await axios.post(`${API}/quotations`, { ...form, subtotal, total });
      fetchQuotes(); setModal(false); resetForm();
    } catch (e) { alert("Error creating quote: " + e.message); }
  };

  const openDetail = async (id) => {
    try {
      const r = await axios.get(`${API}/quotations/${id}`);
      setSelectedQuote(r.data); setDetailOpen(true);
    } catch { alert("Error loading quote details"); }
  };

  const updateQuote = async () => {
    try {
      await axios.put(`${API}/quotations/${selectedQuote.id}`, {
        ...selectedQuote, subtotal, total,
      });
      fetchQuotes(); setDetailOpen(false);
    } catch (e) { alert("Error updating quote: " + e.message); }
  };

  const deleteQuote = async (id, permanent = false) => {
    const msg = permanent 
      ? "Permanently delete this quotation? This action is irreversible!"
      : "Archive this quotation? You can still view it in the list.";
    if (!confirm(msg)) return;

    try {
      await axios.delete(`${API}/quotations/${id}${permanent ? "?permanent=true" : ""}`);
      fetchQuotes();
      if (detailOpen) setDetailOpen(false);
    } catch (e) { alert("Error deleting quote: " + e.message); }
  };

  const duplicateQuote = async (quote) => {
    try {
      const r = await axios.get(`${API}/quotations/${quote.id}`);
      const o = r.data;
      setForm({
        leadId: o.leadId || "", campaignId: o.campaignId || "",
        tax: o.tax || 18, discount: o.discount || 0,
        validUntil: "", notes: o.notes || "",
        items: o.items.map(i => ({
          name: i.name, description: i.description,
          quantity: i.quantity, price: i.price,
        })),
      });
      setModal(true);
    } catch { alert("Error duplicating quote"); }
  };

  const convertToInvoice = async (id) => {
    if (!confirm("Convert this accepted quote to an invoice?")) return;
    try {
      const r = await axios.post(`${API}/quotations/${id}/convert`);
      alert(`Invoice created: ${r.data.invoiceNumber}`); fetchQuotes();
    } catch (e) { alert(e.response?.data?.error || "Error converting to invoice"); }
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
    if (!confirm(`Delete ${selectedQuotes.length} quotations?`)) return;
    try {
      await Promise.all(selectedQuotes.map(id => axios.delete(`${API}/quotations/${id}`)));
      fetchQuotes(); setSelectedQuotes([]);
    } catch { alert("Error deleting quotations"); }
  };

  const bulkUpdateStatus = async (status) => {
    try {
      await Promise.all(
        selectedQuotes.map(id =>
          axios.patch(`${API}/quotations/${id}/status`, { status })
        )
      );
      fetchQuotes(); setSelectedQuotes([]);
    } catch { alert("Error updating status"); }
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
    validUntil: "", notes: "",
    items: [{ name: "", description: "", quantity: 1, price: 0 }],
  });

  /* ─── UI HELPERS ─────────────────────────────────────────── */
  const getStatusIcon = (status) => ({
    Draft:    <Pencil       size={13} className="text-slate-600" />,
    Sent:     <Send         size={13} className="text-blue-600" />,
    Viewed:   <Eye          size={13} className="text-purple-600" />,
    Accepted: <CheckCircle2 size={13} className="text-emerald-600" />,
    Rejected: <XCircle      size={13} className="text-red-600" />,
    Expired:  <AlertCircle  size={13} className="text-orange-600" />,
  }[status] || null);

  const getStatusColor = (status) => ({
    Draft:    "bg-slate-100  text-slate-700  border-slate-200",
    Sent:     "bg-blue-100   text-blue-700   border-blue-200",
    Viewed:   "bg-purple-100 text-purple-700 border-purple-200",
    Accepted: "bg-emerald-100 text-emerald-700 border-emerald-200",
    Rejected: "bg-red-100    text-red-700    border-red-200",
    Expired:  "bg-orange-100 text-orange-700 border-orange-200",
  }[status] || "bg-gray-100 text-gray-700");

  const fmt = (n) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 }).format(n || 0);

  const fmtDate = (d) => {
    if (!d) return "—";
    return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };

  /* ─── RENDER ─────────────────────────────────────────────── */
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-purple-50 p-4">
      <div className="max-w-7xl mx-auto">

        {/* ── HEADER ─────────────────────────────────────────── */}
        <div className="mb-8">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight mb-0.5">Invoices</h1>
              <p className="text-slate-500 text-[10px] mt-0.5 uppercase font-bold tracking-wider">Manage enterprise quotes</p>
            </div>
            <button onClick={() => setModal(true)}
              className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-5 py-2.5 rounded-xl font-bold shadow-lg shadow-indigo-100 hover:shadow-xl hover:scale-[1.03] transition-all flex items-center gap-2 text-sm"
            >
              <Plus size={18} /> New Quotation
            </button>
          </div>

          {/* ── STATS ──────────────────────────────────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            {[
              { icon: <Receipt className="text-indigo-600" />,    label: "Total Quotations", value: analytics.total,    sub: fmt(analytics.totalValue),                  color: "indigo" },
              { icon: <CheckCircle2 className="text-emerald-600" />, label: "Accepted",       value: analytics.accepted, sub: fmt(analytics.acceptedValue),               color: "emerald" },
              { icon: <Clock className="text-amber-600" />,       label: "Pending",           value: analytics.pending,  sub: `${analytics.conversionRate.toFixed(1)}% conversion`, color: "amber" },
              { icon: <TrendingUp className="text-purple-600" />, label: "Avg. Value",        value: fmt(analytics.avgValue), sub: `across ${analytics.total} quotes`,    color: "purple" },
            ].map(({ icon, label, value, sub, color }) => (
              <div key={label} className="bg-white rounded-xl shadow-sm border border-slate-200 p-3 hover:shadow-md transition-shadow">
                <div className={`inline-flex p-2 rounded-lg mb-2 bg-${color}-50`}>{icon}</div>
                <div className="text-xl font-bold text-slate-900 mb-0.5">{value}</div>
                <div className="text-[10px] font-medium text-slate-600 mb-0.5">{label}</div>
                <div className="text-[10px] text-slate-400">{sub}</div>
              </div>
            ))}
          </div>

          {/* ── FILTERS ────────────────────────────────────────── */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-2 grid grid-cols-1 md:grid-cols-6 gap-2">
              <div className="md:col-span-2">
                <input
                  type="text" placeholder="Filter by quote # or lead..."
                  value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                />
              </div>
              {[
                {
                  value: statusFilter, onChange: e => setStatusFilter(e.target.value),
                  options: [["All","All Statuses"],["Draft","Draft"],["Sent","Sent"],["Viewed","Viewed"],["Accepted","Accepted"],["Rejected","Rejected"],["Expired","Expired"]],
                },
                {
                  value: leadFilter, onChange: e => setLeadFilter(e.target.value),
                  options: [["All","All Leads"], ...[...new Set(quotes.map(q => q.lead).filter(Boolean))].map(l => [l, l])],
                },
                {
                  value: sortBy, onChange: e => setSortBy(e.target.value),
                  options: [["newest","Newest First"],["oldest","Oldest First"],["value-high","Highest Value"],["value-low","Lowest Value"]],
                },
              ].map((sel, idx) => (
                <select key={idx} value={sel.value} onChange={sel.onChange}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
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
        </div>

        {/* ── TABLE ──────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-3 py-2">
                  <input type="checkbox"
                    checked={selectedQuotes.length === paginatedQuotes.length && paginatedQuotes.length > 0}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </th>
                <th className="px-3 py-2">Invoice #</th>
                <th className="px-3 py-2">Lead / Client</th>
                <th className="px-3 py-2">Quote Ref</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Amount</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedQuotes.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-16 text-center text-slate-400">
                    {searchTerm || statusFilter !== "All" || leadFilter !== "All"
                      ? "No quotations match your filters."
                      : "No quotations yet. Create your first quotation to get started."}
                  </td>
                </tr>
              ) : paginatedQuotes.map(q => {
                const lead = leads.find(l => String(l.id) === String(q.leadId) || l.name === q.lead);
                return (
                  <tr 
                    key={q.id} 
                    onClick={() => {
                      if (!q.is_active) return;
                      openDetail(q.id);
                    }}
                    className={`transition-all group relative ${
                      q.is_active 
                        ? "hover:bg-slate-50 cursor-pointer" 
                        : "bg-slate-50 opacity-50 grayscale select-none"
                    }`}
                  >
                    {!q.is_active && (
                      <div className="absolute inset-0 flex items-center justify-end px-4 z-10 pointer-events-none group-hover:pointer-events-auto opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteQuote(q.id, true);
                          }}
                          className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors shadow-sm cursor-pointer"
                          title="Permanently Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    )}
                    <td className="px-3 py-2">
                      <input type="checkbox" checked={selectedQuotes.includes(q.id)}
                        onChange={() => toggleSelectQuote(q.id)}
                        onClick={e => e.stopPropagation()}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="px-4 py-3 font-semibold text-indigo-600 cursor-pointer hover:text-indigo-700"
                      onClick={() => openDetail(q.id)}>
                      {q.quoteNumber}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {q.lead?.charAt(0).toUpperCase() || "?"}
                        </div>
                        <div>
                          <div className="font-medium text-slate-900 text-sm">{q.lead || "—"}</div>
                          {lead?.company && (
                            <div className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                              <Building2 size={10} />{lead.company}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      {q.campaign
                        ? <span className="inline-flex px-2.5 py-1 text-xs font-medium rounded-lg bg-blue-50 text-blue-700">{q.campaign}</span>
                        : <span className="text-slate-300 text-sm">—</span>}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500">{fmtDate(q.createdAt)}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{fmt(q.total)}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full border ${getStatusColor(q.status)}`}>
                        {getStatusIcon(q.status)}{q.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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
          subtotal={subtotal} taxAmount={taxAmount} total={total}
          updateItem={updateItem} addItem={addItem} removeItem={removeItem}
          onUpdate={updateQuote} onDelete={deleteQuote}
          onDuplicate={duplicateQuote} onConvert={convertToInvoice}
          onPDF={downloadPDF}
          onClose={() => setDetailOpen(false)}
          getStatusColor={getStatusColor} getStatusIcon={getStatusIcon}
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
    <Overlay onClose={onClose}>
      <ModalBox>
        <ModalHead title="Create New Quotation" onClose={onClose} />

        <div className="p-8 overflow-y-auto flex-1 space-y-6">
          {/* Lead & Campaign */}
          <div className="grid grid-cols-2 gap-5">
            <Field label="Lead" required>
              <select value={form.leadId} onChange={e => setForm({ ...form, leadId: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-4 py-2.5 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm">
                <option value="">Select Lead</option>
                {leads.map(l => (
                  <option key={l.id} value={l.id}>{l.name}{l.company ? ` (${l.company})` : ""}</option>
                ))}
              </select>
            </Field>
            <Field label="Campaign (Optional)">
              <select value={form.campaignId} onChange={e => setForm({ ...form, campaignId: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-4 py-2.5 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm">
                <option value="">No Campaign</option>
                {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </div>

          {/* Lead Preview */}
          {selLead && (
            <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-100 rounded-xl p-5">
              <div className="flex items-center gap-4 mb-3">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center text-white font-bold text-lg">
                  {selLead.name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-bold text-slate-900">{selLead.name}</p>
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

          {/* Valid Until */}
          <Field label="Valid Until">
            <input type="date" value={form.validUntil}
              onChange={e => setForm({ ...form, validUntil: e.target.value })}
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
            />
          </Field>

          {/* Items */}
          <Field label="Line Items">
            <LineItems items={form.items} boms={boms}
              updateItem={(i, f, v) => updateItem(i, f, v, false)}
              addItem={() => addItem(false)}
              removeItem={i => removeItem(i, false)}
            />
          </Field>

          {/* Notes */}
          <Field label="Notes & Terms">
            <textarea rows={3} value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })}
              placeholder="Payment terms, delivery conditions, special notes..."
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
            />
          </Field>

          <Summary subtotal={subtotal} taxAmount={taxAmount} total={total}
            tax={form.tax} discount={form.discount}
            setTax={v => setForm({ ...form, tax: v })}
            setDiscount={v => setForm({ ...form, discount: v })}
          />
        </div>

        <ModalFoot>
          <button onClick={onClose} className="px-6 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-all">Cancel</button>
          <button onClick={onSubmit} className="px-8 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl text-sm font-semibold shadow-lg hover:shadow-xl transition-all">Create Quotation</button>
        </ModalFoot>
      </ModalBox>
    </Overlay>
  );
}

/* ═══════════════════════════════════════════════════════════
   DETAIL MODAL
═══════════════════════════════════════════════════════════ */
function DetailModal({ 
  quote, setQuote, leads, campaigns, 
  subtotal, taxAmount, total, 
  updateItem, addItem, removeItem, 
  onUpdate, onDelete, onDuplicate, onConvert, onPDF, onClose,
  getStatusColor, getStatusIcon, fmt, fmtDate, boms 
}) {
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState("details");

  const lead     = leads?.find(l => String(l.id) === String(quote.leadId) || l.name === quote.lead);
  const campaign = campaigns?.find(c => c.name === quote.campaign);

  const handleSave = () => {
    onUpdate(quote.id, quote);
    setEditing(false);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[110] p-4">
      <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden max-h-[95vh] flex flex-col scale-in-center"
        onClick={e => e.stopPropagation()}>
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between bg-gradient-to-r from-slate-50 to-white flex-shrink-0">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h2 className="text-2xl font-bold text-slate-900">{quote.quoteNumber}</h2>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full border ${getStatusColor(quote.status)} bg-white`}>
                {getStatusIcon(quote.status)}{quote.status}
              </span>
            </div>
            <p className="text-sm text-slate-500">Created {fmtDate(quote.createdAt)}</p>
          </div>
          <button onClick={onClose}
            className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 transition-all">
            <X size={18} />
          </button>
        </div>

        {/* Tabs Bar */}
        {!editing && (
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
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50">
          <div className="max-w-4xl mx-auto space-y-6">
            {tab === "details" ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left: General Info & Items */}
                <div className="space-y-6">
                  <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-6">
                     <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Core Attributes</p>
                     <div className="grid grid-cols-2 gap-6">
                        <Field label="Quotation Name" required>
                          {editing 
                            ? <input className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none bg-white transition-all shadow-sm" value={quote.name} onChange={e => setQuote({...quote, name: e.target.value})} />
                            : <p className="text-sm font-bold text-slate-900 px-1">{quote.name}</p>
                          }
                        </Field>
                        <Field label="Status">
                          {editing
                            ? <select className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none bg-white transition-all shadow-sm" value={quote.status} onChange={e => setQuote({...quote, status: e.target.value})}>
                                <option>Draft</option><option>Sent</option><option>Accepted</option><option>Rejected</option><option>Archived</option>
                              </select>
                            : <div className={`inline-flex px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(quote.status)} shadow-sm`}>{quote.status}</div>
                          }
                        </Field>
                     </div>
                  </div>

                  {editing && (
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Line Items</p>
                      <LineItems 
                        items={quote.items || []} 
                        boms={boms}
                        updateItem={(i, f, v) => updateItem(i, f, v, true)}
                        addItem={() => addItem(true)}
                        removeItem={i => removeItem(i, true)}
                      />
                    </div>
                  )}

                  {!editing && (
                    <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm border-slate-100">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-50 border-b border-slate-100">
                          <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">
                            <th className="px-6 py-4">Item Description</th>
                            <th className="px-6 py-4 text-center">Qty</th>
                            <th className="px-6 py-4 text-right">Ext. Price</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {(quote.items || []).map((it, idx) => (
                            <tr key={idx}>
                              <td className="px-6 py-4 font-bold text-slate-800">{it.name}</td>
                              <td className="px-6 py-4 text-center font-bold text-slate-500">{it.quantity}</td>
                              <td className="px-6 py-4 text-right font-black text-slate-900">{fmt(it.quantity * it.price)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Right: Relations & Summary */}
                <div className="space-y-6">
                   <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-6">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Associations</p>
                      <Row label="Related Lead" value={lead?.name || "Unlinked"} />
                      <Row label="Involved Campaign" value={campaign?.name || "None"} />
                      <Row label="Total Value" value={fmt(total)} />
                   </div>

                   <Summary subtotal={subtotal} taxAmount={taxAmount} total={total}
                     tax={quote.tax} discount={quote.discount}
                     setTax={v => setQuote({ ...quote, tax: v })}
                     setDiscount={v => setQuote({ ...quote, discount: v })}
                     readOnly={!editing}
                   />

                   {!editing && (
                    <div className="flex flex-wrap gap-2">
                      <ActionChip icon={<ArrowUpRight size={14}/>} onClick={() => onDuplicate(quote)}>Duplicate</ActionChip>
                      <ActionChip icon={<FileText size={14}/>} onClick={onPDF}>Get PDF</ActionChip>
                      {quote.status === "Accepted" && (
                        <ActionChip icon={<CheckCircle2 size={14}/>} green onClick={onConvert}>Confirm Invoice</ActionChip>
                      )}
                    </div>
                   )}
                </div>
              </div>
            ) : (
              /* Preview tab */
              <div className="bg-white rounded-3xl p-12 shadow-inner border border-slate-100 min-h-[600px]">
                {/* PDF Simulation */}
                <div className="max-w-2xl mx-auto space-y-12">
                   <div className="flex justify-between items-start border-b-2 border-slate-900 pb-8">
                      <div>
                        <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase mb-1">Quotation</h1>
                        <p className="text-slate-400 font-bold text-sm tracking-widest">{quote.quoteNumber}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-black text-indigo-600">BOPP CRM</p>
                        <p className="text-xs text-slate-500 font-bold uppercase tracking-tighter">Premium Enterprise Solution</p>
                      </div>
                   </div>

                   <div className="grid grid-cols-2 gap-12">
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Prepared For</p>
                        <p className="text-xl font-bold text-slate-900">{lead?.name || "Valued Client"}</p>
                        <p className="text-sm text-slate-500 mt-1">{lead?.company}</p>
                        <p className="text-sm text-slate-500">{lead?.email}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Validity</p>
                        <p className="text-sm font-bold text-slate-900">Issued: {fmtDate(quote.createdAt)}</p>
                        <p className="text-sm text-slate-500">Expires: 30 Days from issue</p>
                      </div>
                   </div>

                   <div>
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b-2 border-slate-900 text-left">
                            <th className="py-4 font-black uppercase">Service / Item</th>
                            <th className="py-4 text-center font-black uppercase">Qty</th>
                            <th className="py-4 text-right font-black uppercase">Ext. Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(quote.items || []).map((it, idx) => (
                            <tr key={idx}>
                              <td className="py-4 font-bold text-slate-900">{it.name}</td>
                              <td className="py-4 text-center text-slate-500">{it.quantity}</td>
                              <td className="py-4 text-right font-bold text-slate-900">{fmt(it.quantity * it.price)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                   </div>

                   <div className="pt-8 flex justify-end">
                      <div className="w-64 space-y-3">
                        <div className="flex justify-between text-xs font-bold text-slate-400 uppercase">
                          <span>Subtotal</span><span>{fmt(subtotal)}</span>
                        </div>
                        <div className="flex justify-between text-xs font-bold text-slate-400 uppercase">
                          <span>Tax ({quote.tax}%)</span><span>{fmt(taxAmount)}</span>
                        </div>
                        <div className="flex justify-between pt-3 border-t-2 border-slate-900 font-black text-slate-900">
                          <span>Grand Total</span><span>{fmt(total)}</span>
                        </div>
                      </div>
                   </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-8 py-6 border-t border-slate-100 bg-slate-50/50 flex flex-wrap gap-3 items-center justify-between flex-shrink-0">
          <div className="flex gap-3">
            {editing ? (
              <>
                <button onClick={handleSave}
                  className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:shadow-xl hover:scale-[1.02] transition-all">
                  Save Changes
                </button>
                <button onClick={() => setEditing(false)}
                  className="px-6 py-3 border border-slate-200 bg-white rounded-2xl font-bold text-slate-600 hover:bg-slate-50 transition-all">
                  Discard
                </button>
              </>
            ) : (
              <>
                <button onClick={() => setEditing(true)}
                  className="px-8 py-3 bg-white border border-slate-200 rounded-2xl font-bold text-slate-800 shadow-sm hover:shadow-md hover:bg-slate-50 transition-all flex items-center gap-2">
                  <Pencil size={16} /> Edit Quotation
                </button>
                <button onClick={onDuplicate}
                  className="px-6 py-3 border border-slate-200 bg-white rounded-2xl font-bold text-slate-600 hover:bg-slate-50 transition-all">
                  Duplicate
                </button>
              </>
            )}
          </div>
          {!editing && (
            <button onClick={() => onDelete(quote.id)}
              className="px-6 py-3 text-red-500 font-bold hover:bg-red-50 rounded-2xl transition-all flex items-center gap-2">
              <Trash2 size={16} /> Delete
            </button>
          )}
        </div>
      </div>
      <style>{`@keyframes slideIn{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   LINE ITEMS
═══════════════════════════════════════════════════════════ */
function LineItems({ items, updateItem, addItem, removeItem, readOnly, boms }) {
  const navigate = useNavigate();

  const handleViewBOM = async (bomId) => {
    if (bomId) navigate(`/bom/${bomId}`);
  };

  const handleBOMChange = (i, unifiedId) => {
    const bom = boms.find(b => String(b.id) === String(unifiedId));
    if (bom) {
      updateItem(i, "name", bom.bom_name);
      updateItem(i, "price", bom.standard_cost || 0);
      updateItem(i, "bom_id", bom.id); // This is now the unified string ID
      updateItem(i, "material_id", bom.material_id);
    }
  };

  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="bg-slate-50 rounded-xl border border-slate-200 p-4">
          <div className="flex gap-4 items-center">
            <div className="flex-grow">
              {readOnly ? (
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
              ) : (
                <select 
                  value={item.bom_id || ""}
                  onChange={e => handleBOMChange(i, e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-sm"
                >
                  <option value="">Select BOM *</option>
                  {boms.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.bom_name} ({b.bom_number})
                    </option>
                  ))}
                </select>
              )}
            </div>
            
            <div className="w-32">
              <input 
                type="number" 
                placeholder="Qty" 
                value={item.quantity} 
                min="1" 
                disabled={readOnly}
                onChange={e => updateItem(i, "quantity", Number(e.target.value))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-sm"
              />
            </div>

            {!readOnly && (
              <button 
                onClick={() => removeItem(i)}
                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
        </div>
      ))}
      {!readOnly && (
        <button onClick={addItem}
          className="w-full py-3 border-2 border-dashed border-indigo-200 rounded-xl text-indigo-600 font-semibold text-sm hover:border-indigo-400 hover:bg-indigo-50 transition-all">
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
    <div className="bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl p-5 space-y-4 border border-slate-200">
      <Row label="Subtotal" value={`₹ ${subtotal.toFixed(2)}`} />

      <div className="flex justify-between items-center">
        <span className="text-slate-700 font-medium text-sm">Tax (%)</span>
        <div className="flex items-center gap-3">
          {readOnly
            ? <span className="text-sm font-semibold text-slate-700">{tax}%</span>
            : <input type="number" min="0" max="100" value={tax}
                onChange={e => setTax(Number(e.target.value))}
                className="w-20 border border-slate-300 rounded-lg px-3 py-1.5 text-right text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
              />}
          <span className="text-sm text-slate-500">= ₹ {taxAmount.toFixed(2)}</span>
        </div>
      </div>

      <div className="flex justify-between items-center">
        <span className="text-slate-700 font-medium text-sm">Discount (₹)</span>
        {readOnly
          ? <span className="text-sm font-semibold text-slate-700">₹ {Number(discount).toFixed(2)}</span>
          : <input type="number" min="0" value={discount}
              onChange={e => setDiscount(Number(e.target.value))}
              className="w-32 border border-slate-300 rounded-lg px-3 py-1.5 text-right text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
            />}
      </div>

      <div className="flex justify-between font-bold text-lg pt-4 border-t-2 border-slate-300">
        <span className="text-slate-900">Total Amount</span>
        <span className="text-indigo-600">₹ {total.toFixed(2)}</span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   SMALL SHARED UI PRIMITIVES
═══════════════════════════════════════════════════════════ */
function Field({ label, required, children }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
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
      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
        green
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
      className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
        active
          ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg"
          : "border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
      }`}>
      {children}
    </button>
  );
}

function Overlay({ onClose, children }) {
  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      {children}
    </div>
  );
}

function ModalBox({ children }) {
  return (
    <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
      {children}
    </div>
  );
}

function ModalHead({ title, onClose }) {
  return (
    <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-gradient-to-r from-slate-50 to-white flex-shrink-0">
      <h2 className="text-xl font-bold text-slate-900">{title}</h2>
      <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors">
        <X size={20} />
      </button>
    </div>
  );
}

function ModalFoot({ children }) {
  return (
    <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 flex-shrink-0">
      {children}
    </div>
  );
}
