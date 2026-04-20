import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { bomService } from "../services/bomService";
import {
  Plus, X, Pencil, Eye, Trash2, Download,
  Send, Copy, Receipt, Building2,
  CheckCircle2, Clock, XCircle, AlertCircle, TrendingUp,
  ArrowUpRight, FileText, Layers, Package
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
    referenceNumber: "", contactPerson: "",
    paymentTerms: "100% Advance", deliveryTerms: "EXW - Ex Works",
    leadTime: "2-4 Weeks", shippingAddress: "",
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
          bom_id: i.bom_id ? (((i.bom_type === "hierarchical" || i.bom_id.toString().startsWith("smp_")) && !i.bom_id.toString().startsWith("smp_")) ? `smp_${i.bom_id}` : ((i.bom_type === "standard" && !i.bom_id.toString().startsWith("hdr_")) ? `hdr_${i.bom_id}` : i.bom_id)) : "",
          material_id: i.material_id,
          characteristic_selections: i.characteristic_selections || {},
          matched_variant_code: i.matched_variant_code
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
    referenceNumber: "", contactPerson: "",
    paymentTerms: "100% Advance", deliveryTerms: "EXW - Ex Works",
    leadTime: "2-4 Weeks", shippingAddress: "",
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
              <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mb-0.5">Invoices</h1>
              <p className="text-slate-500 text-[10px] mt-0.5 uppercase font-semibold tracking-wider">Manage enterprise quotes</p>
            </div>
            <button onClick={() => setModal(true)}
              className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-5 py-2.5 rounded-xl font-semibold shadow-lg shadow-indigo-100 hover:shadow-xl hover:scale-[1.03] transition-all flex items-center gap-2 text-sm"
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
                <div className="text-xl font-semibold text-slate-900 mb-0.5">{value}</div>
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
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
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
                    <td className="px-4 py-3 font-semibold text-slate-900">{fmt(q.total)}</td>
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
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center text-white font-semibold text-lg">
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
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-6">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Commercial & Logistics</p>
            <div className="grid grid-cols-2 gap-5">
              <Field label="Customer Reference">
                <input type="text" value={form.referenceNumber}
                  onChange={e => setForm({ ...form, referenceNumber: e.target.value })}
                  placeholder="PO # or Inquiry Ref"
                  className="w-full border border-slate-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
                />
              </Field>
              <Field label="Contact Person">
                <input type="text" value={form.contactPerson}
                  onChange={e => setForm({ ...form, contactPerson: e.target.value })}
                  placeholder="Name of recipient"
                  className="w-full border border-slate-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-5">
              <Field label="Payment Terms">
                <select value={form.paymentTerms} onChange={e => setForm({ ...form, paymentTerms: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-4 py-2.5 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm">
                  <option>100% Advance</option>
                  <option>50% Advance, 50% Before Dispatch</option>
                  <option>Net 30 Days</option>
                  <option>Net 45 Days</option>
                  <option>Against Delivery</option>
                </select>
              </Field>
              <Field label="Delivery Terms (Incoterms)">
                 <select value={form.deliveryTerms} onChange={e => setForm({ ...form, deliveryTerms: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-4 py-2.5 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm">
                  <option>EXW - Ex Works</option>
                  <option>FOB - Free On Board</option>
                  <option>CIF - Cost, Insurance & Freight</option>
                  <option>DAP - Delivered At Place</option>
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-5">
              <Field label="Lead Time">
                <input type="text" value={form.leadTime}
                  onChange={e => setForm({ ...form, leadTime: e.target.value })}
                  placeholder="e.g. 2-4 Weeks after PO confirmation"
                  className="w-full border border-slate-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
                />
              </Field>
              <Field label="Shipping Address">
                <textarea rows={2} value={form.shippingAddress}
                  onChange={e => setForm({ ...form, shippingAddress: e.target.value })}
                  placeholder="Leave empty if same as company address"
                  className="w-full border border-slate-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
                />
              </Field>
            </div>
          </div>

          {/* Valid Until */}
          <div className="grid grid-cols-1 gap-5">
            <Field label="Validity Period">
              <input type="date" value={form.validUntil}
                onChange={e => setForm({ ...form, validUntil: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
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
  subtotal, taxAmount, total, 
  updateItem, addItem, removeItem, 
  onUpdate, onDelete, onDuplicate, onConvert, onPDF, onClose,
  getStatusColor, getStatusIcon, fmt, fmtDate, boms 
}) {
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState("details");

  const lead     = leads?.find(l => String(l.id) === String(quote.leadId) || l.name === quote.lead);
  const campaign = campaigns?.find(c => c.name === quote.campaign);
 
  // Local real-time calculations to avoid "stuck" valuation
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
    // Auto-resolve components for existing items if they are missing
    const resolveAll = async () => {
      let changed = false;
      const updatedItems = await Promise.all((quote.items || []).map(async (it) => {
        if (it.bom_id && (!it.components || it.components.length === 0)) {
          try {
            // Fix: BOM Service expects prefixed IDs to distinguish Standard vs Hierarchical
            const fullBomId = (it.bom_type === "hierarchical" || it.bom_type === "Hierarchical") 
              ? `smp_${it.bom_id}` 
              : `hdr_${it.bom_id}`;

            const res = await bomService.resolve_bom_components(fullBomId, it.characteristic_selections || {});
            changed = true;
            return { ...it, components: res.components || [] };
          } catch (err) {
            console.error("Resolution failed for", it.name, err);
            return it;
          }
        }
        return it;
      }));
      if (changed) setQuote({ ...quote, items: updatedItems });
    };
    if (quote.items) resolveAll();
  }, [quote.id]);

  const handleSave = () => {
    onUpdate(quote.id, quote);
    setEditing(false);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center z-[110] p-4">
      <div className="bg-white rounded-[2rem] w-full max-w-5xl shadow-2xl overflow-hidden max-h-[95vh] flex flex-col scale-in-center border border-white/20"
        onClick={e => e.stopPropagation()}>
        
        {/* Header - Minimalist Premium */}
        <div className="px-10 py-10 border-b border-slate-50 flex items-start justify-between bg-white flex-shrink-0 relative">
          <div className="absolute top-0 right-0 p-10">
            <button onClick={onClose}
              className="h-10 w-10 flex items-center justify-center rounded-full hover:bg-slate-50 text-slate-300 transition-all border border-slate-50">
              <X size={20} />
            </button>
          </div>
          <div className="flex gap-10 items-center">
            <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center text-indigo-600 shadow-sm transition-transform hover:scale-110">
               <FileText size={24} strokeWidth={2.5} />
            </div>
            <div>
              <div className="flex items-center gap-4 mb-1">
                <h2 className="text-4xl font-bold text-slate-900 tracking-tighter uppercase tabular-nums">{quote.quoteNumber}</h2>
                <div className={`w-2 h-2 rounded-full ${quote.status === "Accepted" ? "bg-emerald-500" : "bg-indigo-500"} shadow-lg shadow-indigo-100`}></div>
              </div>
              <div className="flex items-center gap-6 text-[9px] text-slate-400 font-semibold uppercase tracking-wider">
                <span>Generated {fmtDate(quote.createdAt)}</span>
                {quote.validUntil && <span>•</span>}
                {quote.validUntil && <span className="text-amber-600">Expires {fmtDate(quote.validUntil)}</span>}
              </div>
            </div>
          </div>
        </div>

        {/* Tabs Bar */}
        {!editing && (
          <div className="px-10 border-b border-slate-100 flex gap-10 bg-white flex-shrink-0">
            {[
              { id: "details", label: "Configuration & Items", icon: <Layers size={14}/> },
              { id: "bom", label: "Consolidated BOM", icon: <Package size={14}/> },
              { id: "preview", label: "Professional Preview", icon: <FileText size={14}/> }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`py-5 text-[11px] font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 ${
                  tab === t.id
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-400 hover:text-slate-600"
                }`}
              >
                {t.icon}{t.label}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-10 bg-slate-50/30">
          <div className="max-w-5xl mx-auto">
            {tab === "details" ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                {/* Left: General Info & Items */}
                <div className="lg:col-span-2 space-y-10">
                  <section className="p-10 border-b border-slate-50">
                    <p className="text-[9px] font-bold text-indigo-500 uppercase tracking-wider mb-10">01. Quotation Specifics</p>
                    <div className="grid grid-cols-2 gap-16">
                        <Field label="Quotation Name">
                          {editing 
                            ? <input className="w-full border-b border-slate-200 py-2 focus:border-indigo-600 outline-none text-xl font-semibold bg-transparent transition-all" value={quote.name} onChange={e => setQuote({...quote, name: e.target.value})} />
                            : <p className="text-3xl font-bold text-slate-900 tracking-tight">{quote.name || "Standard Proposal"}</p>
                          }
                        </Field>
                        <Field label="Operational Status">
                          {editing
                            ? <select className="w-full border-b border-slate-200 py-2 focus:border-indigo-600 outline-none text-base font-semibold bg-transparent" value={quote.status} onChange={e => setQuote({...quote, status: e.target.value})}>
                                <option>Draft</option><option>Sent</option><option>Accepted</option><option>Rejected</option><option>Archived</option>
                              </select>
                            : <div className="flex items-center gap-2 group cursor-default">
                                <div className={`w-2.5 h-2.5 rounded-full ${quote.status === "Accepted" ? "bg-emerald-500" : "bg-indigo-500"}`}></div>
                                <p className="text-sm font-bold text-slate-900 uppercase tracking-widest">{quote.status}</p>
                              </div>
                          }
                        </Field>
                    </div>
                    {!editing && quote.notes && (
                      <div className="mt-12 group">
                        <p className="text-[9px] font-bold text-slate-300 uppercase tracking-widest mb-4">Internal Context</p>
                        <p className="text-sm text-slate-500 font-medium leading-relaxed max-w-2xl border-l-2 border-slate-100 pl-6 group-hover:border-indigo-200 transition-all">{quote.notes}</p>
                      </div>
                    )}
                  </section>

                  <section className="p-10 border-b border-slate-50">
                    <p className="text-[9px] font-bold text-indigo-500 uppercase tracking-wider mb-10">02. Commercial & Logistics</p>
                    {editing ? (
                      <div className="grid grid-cols-2 gap-10">
                        <Field label="Reference"><input className="w-full border-b border-slate-100 py-1 transition-all focus:border-indigo-500 outline-none text-sm font-semibold" value={quote.referenceNumber || ""} onChange={e => setQuote({...quote, referenceNumber: e.target.value})} /></Field>
                        <Field label="POC Name"><input className="w-full border-b border-slate-100 py-1 transition-all focus:border-indigo-500 outline-none text-sm font-semibold" value={quote.contactPerson || ""} onChange={e => setQuote({...quote, contactPerson: e.target.value})} /></Field>
                        <Field label="Payment Terms">
                          <select className="w-full border-b border-slate-100 py-1 outline-none text-sm font-semibold" value={quote.paymentTerms} onChange={e => setQuote({...quote, paymentTerms: e.target.value})}>
                            <option>100% Advance</option><option>Net 30 Days</option><option>50/50 Advance/Dispatch</option>
                          </select>
                        </Field>
                        <Field label="Incoterms"><input className="w-full border-b border-slate-100 py-1 transition-all focus:border-indigo-500 outline-none text-sm font-semibold" value={quote.deliveryTerms} onChange={e => setQuote({...quote, deliveryTerms: e.target.value})} /></Field>
                        <Field label="Lead Time"><input className="w-full border-b border-slate-100 py-1 transition-all focus:border-indigo-500 outline-none text-sm font-semibold" value={quote.leadTime} onChange={e => setQuote({...quote, leadTime: e.target.value})} /></Field>
                        <Field label="Destination"><textarea rows={1} className="w-full border-b border-slate-100 py-1 transition-all focus:border-indigo-500 outline-none text-sm font-semibold" value={quote.shippingAddress} onChange={e => setQuote({...quote, shippingAddress: e.target.value})} /></Field>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-y-12 gap-x-10">
                        <Field label="Reference"><p className="text-base font-bold text-slate-800 tracking-tight">{quote.referenceNumber || "—"}</p></Field>
                        <Field label="Authorized Contact"><p className="text-base font-bold text-slate-800 tracking-tight">{quote.contactPerson || "—"}</p></Field>
                        <Field label="Payment Term"><p className="text-base font-bold text-indigo-600 tracking-tight">{quote.paymentTerms || "Standard"}</p></Field>
                        <Field label="Incoterms"><p className="text-base font-bold text-slate-800 tracking-tight">{quote.deliveryTerms || "EXW"}</p></Field>
                        <Field label="Delivery Window"><p className="text-base font-bold text-slate-800 tracking-tight font-mono">{quote.leadTime || "TBD"}</p></Field>
                        {quote.shippingAddress && (
                          <div className="col-span-3 pt-6">
                            <Field label="Final Destination Site">
                              <p className="text-xs text-slate-400 font-semibold uppercase border border-slate-100 p-4 rounded-xl inline-block group hover:border-indigo-100 transition-all">
                                {quote.shippingAddress}
                              </p>
                            </Field>
                          </div>
                        )}
                      </div>
                    )}
                  </section>

                  <section className="p-10">
                    <p className="text-[9px] font-bold text-indigo-500 uppercase tracking-wider mb-10">03. Line Item Configuration</p>
                    {editing ? (
                      <div className="border border-slate-100 rounded-3xl p-8 bg-slate-50/50">
                        <LineItems 
                          items={quote.items || []} 
                          boms={boms}
                          updateItem={(i, f, v) => updateItem(i, f, v, true)}
                          addItem={() => addItem(true)}
                          removeItem={i => removeItem(i, true)}
                        />
                      </div>
                    ) : (
                      <div className="space-y-12">
                        {(quote.items || []).map((it, idx) => (
                          <div key={idx} className="group">
                            <div className="flex justify-between items-start mb-6">
                              <div>
                                <h4 className="text-xl font-bold text-slate-900 mb-1">{it.name}</h4>
                                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-widest">{it.matched_variant_code ? `Variant Specification: ${it.matched_variant_code}` : "Custom Parameters"}</p>
                              </div>
                              <div className="text-right">
                                <p className="text-2xl font-bold text-indigo-600 tracking-tighter">{fmt(it.quantity * it.price)}</p>
                                <p className="text-[9px] text-slate-400 font-semibold uppercase tracking-widest mt-1">{it.quantity} Unit(s) at {fmt(it.price)}</p>
                              </div>
                            </div>
                            {it.components?.length > 0 && (
                              <div className="pl-10 border-l border-slate-100 mt-6 pb-2">
                                <ComponentTree tree={buildTree(it.components)} fmt={fmt} />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>

                {/* Right: Client info & Summary */}
                <div className="space-y-10">
                   <section>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-6">Client Relations</p>
                      <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm space-y-6">
                        <div className="flex items-center gap-4 mb-2">
                           <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white text-xl font-bold">
                              {lead?.name?.charAt(0).toUpperCase() || "?"}
                           </div>
                           <div>
                              <p className="text-base font-bold text-slate-900 leading-tight">{lead?.name || "Unlinked Client"}</p>
                              <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">{lead?.company || "Individual"}</p>
                           </div>
                        </div>
                        <div className="space-y-3 pt-4 border-t border-slate-50">
                           <ContactRow icon={<Building2 size={14}/>} label="Assoc. Campaign" value={campaign?.name || "Direct Sales"} />
                           <ContactRow icon={<Receipt size={14}/>} label="Currency" value="Indian Rupee (INR)" />
                        </div>
                      </div>
                   </section>

                   <section>
                      <div className="flex items-center justify-between mb-8 px-2">
                         <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Evaluation Total</p>
                         <div className="h-[2px] flex-1 bg-slate-100 mx-6"></div>
                      </div>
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
                   </section>

                   {!editing && (
                    <div className="flex flex-col gap-3 pt-6">
                      <button onClick={onPDF} className="w-full py-5 bg-slate-900 text-white rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-slate-800 transition-all shadow-xl shadow-slate-100 group">
                        <Download size={18}/> Download Official PDF
                      </button>
                      <div className="grid grid-cols-2 gap-3">
                        <button onClick={() => onDuplicate(quote)} className="py-4 border border-slate-200 bg-white text-slate-500 rounded-2xl text-[11px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-slate-50 hover:text-slate-900 transition-all">
                          <Copy size={14}/> Duplicate
                        </button>
                        {quote.status === "Accepted" && (
                          <button onClick={onConvert} className="py-4 bg-emerald-50 text-emerald-700 rounded-2xl text-[11px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-emerald-100 transition-all">
                            <CheckCircle2 size={14}/> Invoice
                          </button>
                        )}
                      </div>
                    </div>
                   )}
                </div>
              </div>
            ) : tab === "bom" ? (
              <div className="p-10 space-y-12">
                <div className="flex items-center justify-between border-b border-slate-100 pb-8">
                  <div>
                    <h3 className="text-2xl font-bold text-slate-900">Manufacturing BOM Breakdown</h3>
                    <p className="text-sm text-slate-500 mt-1">Consolidated view of all selected and resolved components across all line items.</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Total Component Valuation</p>
                    <p className="text-2xl font-bold text-indigo-600 tracking-tighter">{fmt(localSubtotal)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-10">
                  {(quote.items || []).map((it, idx) => (
                    <div key={idx} className="border border-slate-100 rounded-3xl p-8 bg-slate-50/30">
                      <div className="flex items-center gap-4 mb-8 border-b border-slate-100 pb-6">
                        <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 font-bold">
                          {idx + 1}
                        </div>
                        <div>
                          <p className="text-lg font-bold text-slate-900">{it.name}</p>
                          <p className="text-xs text-slate-500 font-medium uppercase tracking-widest">{it.matched_variant_code ? `Variant: ${it.matched_variant_code}` : "Standard Assembly"}</p>
                        </div>
                      </div>
                      {it.components?.length > 0 ? (
                        <ComponentTree tree={buildTree(it.components)} fmt={fmt} />
                      ) : (
                        <p className="text-sm text-slate-400 italic">No BOM components linked or resolved for this item.</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* Preview tab */
              <div className="bg-slate-50 min-h-[900px] flex justify-center p-20 border-t border-slate-100">
                <div className="bg-white w-[210mm] min-h-[297mm] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.08)] p-20 flex flex-col scale-[0.85] origin-top ring-1 ring-slate-100/50">
                   {/* PDF Simulation */}
                   <div className="flex justify-between items-start border-b-4 border-slate-900 pb-10 mb-12">
                      <div>
                        <h1 className="text-5xl font-bold text-slate-900 tracking-tighter uppercase mb-2">Quotation</h1>
                        <p className="text-slate-400 font-semibold text-lg tracking-wider">{quote.quoteNumber}</p>
                      </div>
                      <div className="text-right">
                        <div className="w-16 h-16 bg-indigo-600 rounded-2xl ml-auto mb-4 flex items-center justify-center text-white text-3xl font-bold">B</div>
                        <p className="text-2xl font-bold text-slate-900">BOPP Enterprise</p>
                        <p className="text-xs text-slate-500 font-semibold uppercase tracking-widest">Manufacturing & CRM Solutions</p>
                      </div>
                   </div>

                   <div className="grid grid-cols-2 gap-20 mb-16">
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-6 border-b border-slate-100 pb-2">Client Information</p>
                        <p className="text-2xl font-bold text-slate-900 mb-2">{lead?.name || "Valued Client"}</p>
                        <p className="text-lg font-semibold text-slate-600 mb-4">{lead?.company}</p>
                        <div className="space-y-1 text-slate-500 font-medium">
                           <p>{lead?.email}</p>
                           <p>{lead?.phone}</p>
                           <p className="text-xs mt-4 pt-4 border-t border-slate-50">{lead?.companyAddress}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-6 border-b border-slate-100 pb-2">Reference & Dates</p>
                        <div className="space-y-4">
                           <div>
                              <p className="text-xs font-semibold text-slate-400 uppercase">Issue Date</p>
                              <p className="text-lg font-bold text-slate-900">{fmtDate(quote.createdAt)}</p>
                           </div>
                           <div>
                              <p className="text-xs font-semibold text-slate-400 uppercase">Valid Until</p>
                              <p className="text-lg font-bold text-indigo-600">{quote.validUntil ? fmtDate(quote.validUntil) : "30 Days from Issue"}</p>
                           </div>
                        </div>
                      </div>
                   </div>

                   <div className="flex-1">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b-2 border-slate-900">
                            <th className="py-6 font-bold uppercase tracking-widest text-xs">Description</th>
                            <th className="py-6 text-center font-bold uppercase tracking-widest text-xs">Quantity</th>
                            <th className="py-6 text-right font-bold uppercase tracking-widest text-xs">Unit Cost</th>
                            <th className="py-6 text-right font-bold uppercase tracking-widest text-xs">Extended</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(quote.items || []).map((it, idx) => (
                            <tr key={idx}>
                              <td className="py-8">
                                <p className="font-bold text-slate-900 text-lg mb-1">{it.name}</p>
                                <p className="text-sm text-slate-400 leading-relaxed max-w-md">{it.description}</p>
                              </td>
                              <td className="py-8 text-center text-lg font-semibold text-slate-600">{it.quantity}</td>
                              <td className="py-8 text-right text-lg font-semibold text-slate-600">{fmt(it.price)}</td>
                              <td className="py-8 text-right text-xl font-bold text-slate-900">{fmt(it.quantity * it.price)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                   </div>

                   <div className="pt-12 border-t-4 border-slate-900 mt-12 flex justify-between items-start">
                      <div className="max-w-xs">
                         <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-4">Terms & Conditions</p>
                         <p className="text-[10px] text-slate-400 leading-relaxed uppercase tracking-tighter">
                            Payment is due within 15 days of invoice date. All prices are inclusive of applicable taxes unless stated otherwise. Returns accepted for damaged goods only.
                         </p>
                      </div>
                      <div className="w-80 space-y-4">
                        <div className="flex justify-between text-sm font-semibold text-slate-400 uppercase tracking-widest">
                          <span>Subtotal</span><span>{fmt(subtotal)}</span>
                        </div>
                        <div className="flex justify-between text-sm font-semibold text-slate-400 uppercase tracking-widest">
                          <span>Service Tax ({quote.tax}%)</span><span>{fmt(taxAmount)}</span>
                        </div>
                        {quote.discount > 0 && (
                          <div className="flex justify-between text-sm font-semibold text-emerald-500 uppercase tracking-widest">
                            <span>Promotional Discount</span><span>-{fmt(quote.discount)}</span>
                          </div>
                        )}
                        <div className="flex justify-between pt-6 border-t-2 border-slate-100 font-bold text-slate-900 text-3xl tracking-tighter">
                          <span>Total</span><span className="text-indigo-600">{fmt(total)}</span>
                        </div>
                      </div>
                   </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-10 py-10 border-t border-slate-100 bg-white flex flex-wrap gap-4 items-center justify-between flex-shrink-0">
          <div className="flex gap-6">
            {editing ? (
              <>
                <button onClick={handleSave}
                  className="px-12 py-5 bg-gradient-to-r from-indigo-700 to-blue-800 text-white rounded-[1.5rem] font-bold shadow-2xl shadow-indigo-200 hover:scale-[1.05] active:scale-95 transition-all">
                  Commit All Changes
                </button>
                <button onClick={() => setEditing(false)}
                  className="px-10 py-5 border-2 border-slate-100 bg-white rounded-[1.5rem] font-bold text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all">
                  Discard Edits
                </button>
              </>
            ) : (
              <>
                <button onClick={() => setEditing(true)}
                  className="px-12 py-5 bg-slate-900 border-2 border-slate-900 rounded-[1.5rem] font-bold text-white shadow-xl shadow-slate-200 hover:bg-slate-800 hover:scale-[1.05] active:scale-95 transition-all flex items-center gap-3">
                  <Pencil size={20} /> Modify Configuration
                </button>
              </>
            )}
          </div>
          {!editing && (
            <button onClick={() => onDelete(quote.id)}
              className="px-10 py-5 text-red-500 font-bold hover:bg-red-50 rounded-[1.5rem] transition-all flex items-center gap-3 group">
              <Trash2 size={20} className="group-hover:rotate-12 transition-transform"/> Purge Record
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   COMPONENT TREE RENDERER (Indented for Quotation)
═══════════════════════════════════════════════════════════ */
function ComponentTree({ tree, fmt, level = 0 }) {
  return (
    <div className={`space-y-2 ${level > 0 ? "ml-6 border-l border-slate-100 pl-4 mt-2" : ""}`}>
      {tree.map((node, i) => (
        <div key={i} className="group">
          <div className="flex items-center justify-between py-2 rounded-lg group-hover:bg-slate-50 transition-colors px-2">
            <div className="flex items-center gap-3">
              {node.item_type === "ASSEMBLY" ? (
                <Layers size={14} className="text-orange-500 flex-shrink-0" />
              ) : (
                <Package size={14} className="text-blue-500 flex-shrink-0" />
              )}
              <div>
                <span className={`text-sm ${node.item_type === "ASSEMBLY" ? "font-semibold text-slate-800" : "font-medium text-slate-600"}`}>
                  {node.name}
                </span>
                {node.code && <span className="ml-2 text-[10px] text-slate-400 font-mono">[{node.code}]</span>}
              </div>
            </div>
            <div className="flex items-center gap-6 text-sm">
              <span className="font-semibold text-slate-700">×{node.quantity} <span className="text-[10px] font-medium text-slate-400">{node.uom}</span></span>
              <span className="w-24 text-right font-bold text-slate-900">{fmt(node.quantity * node.unit_cost)}</span>
            </div>
          </div>
          {node.children && node.children.length > 0 && (
            <ComponentTree tree={node.children} fmt={fmt} level={level + 1} />
          )}
        </div>
      ))}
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
  const [loading, setLoading]         = useState(false);
  const [classData, setClassData]     = useState(null);   // { characteristics, components, is_configurable }
  const [selections, setSelections]   = useState({});     // { char_code: value_code }
  const [resolved, setResolved]       = useState(null);   // { components, matched_variant }
  const [error, setError]             = useState("");

  const bom = boms.find(b => String(b.id) === String(bomId));

  // Fetch characteristics when the configurator mounts
  useEffect(() => {
    if (!bomId) return;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const r = await axios.get(`${API}/boms/${bomId}/class-characteristics`);
        setClassData(r.data);

        // Pre-select defaults
        const defaults = {};
        (r.data.characteristics || []).forEach(ch => {
          const def = ch.values.find(v => v.is_default);
          if (def) defaults[ch.char_code] = def.value_code;
        });
        setSelections(defaults);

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
    setLoading(true);
    setError("");
    try {
      const r = await axios.post(`${API}/boms/resolve-components`, { bom_id: bomId, selections });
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

  if (loading && !classData) {
    return (
      <div className="flex items-center gap-3 p-5 bg-indigo-50 border border-indigo-100 rounded-xl text-indigo-600 text-sm font-medium">
        <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
        </svg>
        Loading BOM class characteristics…
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-blue-50/40 p-5 space-y-5 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wider">BOM Configurator</p>
          <p className="text-sm font-semibold text-slate-800 mt-0.5">{bom?.bom_name}</p>
        </div>
        <button onClick={onCancel} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-white rounded-lg transition-all">
          <X size={16} />
        </button>
      </div>

      {error && (
        <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</div>
      )}

      {/* Non-configurable or no characteristics */}
      {classData && !classData.is_configurable && (
        <div className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 flex items-center gap-2">
          <AlertCircle size={13}/> This BOM has no class/characteristics. All components will be used.
        </div>
      )}

      {/* Characteristics Form */}
      {classData?.is_configurable && classData.characteristics?.length > 0 && (
        <div className="space-y-3">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest">Enter Characteristic Values</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {classData.characteristics.map(ch => (
              <div key={ch.char_code} className="space-y-1">
                <label className="block text-xs font-semibold text-slate-600">
                  {ch.char_name}
                  {ch.is_mandatory && <span className="text-red-500 ml-0.5">*</span>}
                  {ch.unit && <span className="text-slate-400 ml-1 font-normal">({ch.unit})</span>}
                </label>
                {ch.values.length > 0 ? (
                  <select
                    value={selections[ch.char_code] || ""}
                    onChange={e => setSelections(s => ({ ...s, [ch.char_code]: e.target.value }))}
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
                    onChange={e => setSelections(s => ({ ...s, [ch.char_code]: e.target.value }))}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent shadow-sm"
                  />
                )}
              </div>
            ))}
          </div>
          <button
            onClick={handleResolve}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-60 transition-all shadow-sm"
          >
            {loading ? (
              <svg className="animate-spin h-3.5 w-3.5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
              </svg>
            ) : <Layers size={14} />}
            Resolve Components
          </button>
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
            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
              <div className="bg-slate-50 border-b border-slate-100 px-6 py-3 flex items-center justify-between">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                  <Layers size={12}/> BOM Architecture ({resolved.components.length} Items)
                </p>
              </div>
              <div className="p-6 overflow-hidden">
                 <ComponentTree 
                   tree={buildTree(resolved.components)} 
                   fmt={(n) => `₹ ${Number(n).toLocaleString("en-IN")}`} 
                 />
              </div>
            </div>
          )}

          {resolved.components.length > 0 && (
            <button
              onClick={handleApply}
              className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-semibold rounded-xl shadow-md hover:shadow-lg hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={15} /> Apply {resolved.components.length} Components to Quotation
            </button>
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
  const [pendingBomId, setPendingBomId]     = useState(null);

  const handleViewBOM = (bomId) => { if (bomId) navigate(`/bom/${bomId}`); };

  // Called when user picks a BOM from the dropdown
  const handleBOMSelect = (i, unifiedId) => {
    const bom = boms.find(b => String(b.id) === String(unifiedId));
    if (!bom) {
      // Clear the item
      updateItem(i, "bom_id",      "");
      updateItem(i, "name",        "");
      updateItem(i, "price",       0);
      updateItem(i, "material_id", "");
      updateItem(i, "components",  []);
      setConfiguringIdx(null);
      setPendingBomId(null);
      return;
    }
    // Set basic BOM info immediately
    updateItem(i, "bom_id",      bom.id);
    updateItem(i, "name",        bom.bom_name);
    updateItem(i, "price",       bom.standard_cost || 0);
    updateItem(i, "material_id", bom.material_id);
    updateItem(i, "components",  []);
    updateItem(i, "characteristic_selections", {}); // Reset selections for new BOM
    updateItem(i, "matched_variant_code", null);
    
    // Open the configurator for this item
    setConfiguringIdx(i);
    setPendingBomId(bom.id);
  };

  // Called when the BOM Configurator resolves components
  const handleComponentsResolved = (i, { bom, components, matched_variant, selections }) => {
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
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
            <div className="flex gap-4 items-start">
              {/* BOM selector / read-only display */}
              <div className="flex-grow">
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
                          <Layers size={12}/> BOM Architecture Breakdown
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
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-sm"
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
                          className="text-[10px] px-3 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 font-semibold shadow-sm transition-all flex items-center gap-1.5"
                        >
                          <Layers size={10} /> Configure Characteristics
                        </button>
                      </div>
                    )}

                    {/* Show applied characteristic selections as chips */}
                    {item.characteristic_selections && Object.keys(item.characteristic_selections).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 px-1">
                        {Object.entries(item.characteristic_selections).map(([k, v]) => (
                          <span key={k} className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-indigo-100 text-indigo-700">
                            {k}: {v}
                          </span>
                        ))}
                        <button
                          onClick={() => { setConfiguringIdx(i); setPendingBomId(item.bom_id); }}
                          className="text-[10px] px-2 py-0.5 rounded-full border border-indigo-200 text-indigo-600 hover:bg-indigo-50 font-medium transition-all"
                        >
                          ✏ Reconfigure
                        </button>
                      </div>
                    )}
                    {/* Resolved components tree preview */}
                    {item.components?.length > 0 && (
                      <div className="border border-indigo-100 rounded-xl overflow-hidden bg-indigo-50/20 mt-4">
                        <div className="px-4 py-2 bg-indigo-50/50 border-b border-indigo-100 text-[10px] font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-2">
                          <CheckCircle2 size={12}/> {item.components.length} Items Configured
                          {item.matched_variant_code && (
                            <span className="ml-auto text-[9px] text-indigo-500 font-semibold uppercase">Variant: {item.matched_variant_code}</span>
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
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-sm"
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
    <div className="bg-slate-900 rounded-[2rem] p-8 space-y-6 shadow-2xl relative overflow-hidden group">
      <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full -mr-16 -mt-16 blur-2xl group-hover:bg-indigo-500/20 transition-all"></div>
      
      <div className="space-y-4 relative z-10">
        <div className="flex justify-between items-center text-slate-400">
          <span className="text-[10px] font-bold uppercase tracking-wider">Net Subtotal</span>
          <span className="text-sm font-semibold text-slate-200">₹ {subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
        </div>
  
        <div className="flex justify-between items-center">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Service Tax</span>
          <div className="flex items-center gap-3">
            {readOnly
              ? <span className="text-sm font-semibold text-slate-200">{tax}%</span>
              : <div className="relative">
                  <input type="number" min="0" max="100" value={tax}
                    onChange={e => setTax(Number(e.target.value))}
                    className="w-16 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-right text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[8px] text-slate-500 font-semibold">%</span>
                </div>}
            <span className="text-[10px] font-semibold text-indigo-400">₹ {taxAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
          </div>
        </div>
  
        <div className="flex justify-between items-center">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Discount Adjust.</span>
          </div>
          {readOnly
            ? <span className="text-sm font-semibold text-emerald-400">- ₹ {Number(discount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
            : <div className="relative">
                <input type="number" min="0" value={discount}
                  onChange={e => setDiscount(Number(e.target.value))}
                  className="w-24 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-right text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[8px] text-slate-500 font-semibold">₹</span>
              </div>}
        </div>
      </div>

      <div className="pt-6 border-t border-slate-800 relative z-10 flex flex-col items-end gap-1">
        <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-wider">Grand Final Valuation</span>
        <span className="text-3xl font-bold text-white tracking-tighter shadow-indigo-500/20 drop-shadow-xl">
          ₹ {total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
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
    <div className="space-y-3">
      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider antialiased">
        {label}{required && <span className="text-indigo-500 ml-1.5 opacity-50">•</span>}
      </label>
      <div className="transition-all duration-300">
        {children}
      </div>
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
