/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/shared/api/httpClient.js";
import { formatCurrency, formatDate } from "@/shared/lib/formatters.js";
import { showError, showMessage, confirmAction } from "@/shared/lib/errors.js";
import { downloadPdf } from "@/shared/lib/downloads.js";
import Modal from "@/shared/ui/overlay/Modal.jsx";
import { GridTableContainer, GridTableHeader, GridTableTh, GridTableTbody, GridTableTr, GridTableTd } from "@/shared/design/EnterpriseGrid.jsx";
import {
  ShoppingCart, CheckCircle2, Clock, XCircle,
  AlertCircle, Eye, Download, TrendingUp,
  Building2, FileText, IndianRupee,
  Hash, Calendar, Info, Phone, Mail, Globe,
  Briefcase, Truck, ArrowRight, Receipt, Trash2, User
} from "lucide-react";

const API = "/api";

export default function SalesOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [leads, setLeads] = useState([]);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  async function fetchAll() {
    try {
      const [so, ld, , cp] = await Promise.all([
        api.get(`${API}/sales-orders`),
        api.get(`${API}/leads`),
        api.get(`${API}/quotations`),
        api.get(`${API}/company-profile`),
      ]);
      setOrders(so.data);
      setLeads(ld.data);
      setCompanyProfile(cp.data || null);
    } catch (e) {
      console.error("Error fetching sales orders:", e);
    }
  }

  useEffect(() => {
    fetchAll();
  }, []);

  /* ─── Analytics ─────────────────────────────────── */
  const analytics = useMemo(() => {
    const total = orders.length;
    const completed = orders.filter(o => o.status === "Completed");
    const openOrders = orders.filter(o => o.status === "Open");
    const inProcess = orders.filter(o => o.status === "In Process");
    const totalValue = orders.reduce((s, o) => s + (o.total || 0), 0);
    const openValue = openOrders.reduce((s, o) => s + (o.total || 0), 0);
    return {
      total,
      completed: completed.length,
      open: openOrders.length,
      inProcess: inProcess.length,
      totalValue,
      openValue
    };
  }, [orders]);

  /* ─── Filter + Sort ──────────────────────────────── */
  const filtered = useMemo(() => {
    let f = orders;
    if (searchTerm)
      f = f.filter(o =>
        o.salesOrderNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        o.leadName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        o.quoteNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        o.purchaseOrderNumber?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    if (statusFilter !== "All") f = f.filter(o => o.status === statusFilter);
    return [...f].sort((a, b) => {
      if (sortBy === "newest") return new Date(b.createdAt) - new Date(a.createdAt);
      if (sortBy === "oldest") return new Date(a.createdAt) - new Date(b.createdAt);
      if (sortBy === "value-high") return (b.total || 0) - (a.total || 0);
      if (sortBy === "value-low") return (a.total || 0) - (b.total || 0);
      return 0;
    });
  }, [orders, searchTerm, statusFilter, sortBy]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  /* ─── Actions ────────────────────────────────────── */
  const openDetail = async (order) => {
    try {
      const res = await api.get(`${API}/sales-orders/${order.id}`);
      const lead = leads.find(l => l.id === order.leadId || l.name === order.leadName);
      setSelected({ ...res.data, lead });
      setDetailOpen(true);
    } catch (e) {
      showError(e, "Error loading sales order details");
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`${API}/sales-orders/${id}/status`, { status });
      fetchAll();
      if (selected?.id === id) setSelected(prev => ({ ...prev, status }));
      showMessage(`Sales order status updated to ${status}`);
    } catch (e) {
      showError(e, "Error updating sales order status");
    }
  };

  const convertToInvoice = async (id) => {
    if (!(await confirmAction("Generate final customer invoice for this sales order?"))) return;
    try {
      const r = await api.post(`${API}/sales-orders/${id}/convert-to-invoice`);
      showMessage(`Invoice created successfully: ${r.data.invoiceNumber}`);
      fetchAll();
      setDetailOpen(false);
      navigate("/invoices");
    } catch (e) {
      showError(e, "Error converting to invoice");
    }
  };

  const deleteOrder = async (id) => {
    if (!(await confirmAction("Delete this sales order? Linked invoices will prevent deletion."))) return;
    try {
      await api.delete(`${API}/sales-orders/${id}`);
      showMessage("Sales order deleted");
      fetchAll();
      setDetailOpen(false);
    } catch (e) {
      showError(e, "Error deleting sales order");
    }
  };

  /* ─── Helpers ────────────────────────────────────── */
  const fmt = (n) => formatCurrency(n, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const fmtDate = (d) => formatDate(d);

  const statusColor = (s) => ({
    Open: "bg-blue-50/80 text-blue-800 border-blue-200/50 shadow-[0_1px_2px_rgba(59,130,246,0.05)]",
    "In Process": "bg-amber-50/80 text-amber-800 border-amber-200/50 shadow-[0_1px_2px_rgba(245,158,11,0.05)]",
    Completed: "bg-emerald-50/80 text-emerald-800 border-emerald-200/50 shadow-[0_1px_2px_rgba(16,185,129,0.05)]",
    Rejected: "bg-rose-50/80 text-rose-800 border-rose-200/50 shadow-[0_1px_2px_rgba(244,63,94,0.05)]",
  }[s] || "bg-slate-50/80 text-slate-700 border-slate-200/50");

  const statusIcon = (s) => ({
    Open: <Clock size={11} strokeWidth={2.5} />,
    "In Process": <Clock size={11} strokeWidth={2.5} className="animate-pulse" />,
    Completed: <CheckCircle2 size={11} strokeWidth={2.5} />,
    Rejected: <XCircle size={11} strokeWidth={2.5} />,
  }[s] || <Info size={11} strokeWidth={2.5} />);

  return (
    <div className="h-full bg-slate-50 p-4 flex flex-col">
      <div className="max-w-7xl mx-auto w-full flex-1 flex flex-col min-h-0">
        {/* Header */}
        <div className="shrink-0 mb-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight mb-0.5">Sales Orders</h1>
            <p className="text-slate-500 text-sm">Standard document registry, shipping parameters, and commercial fulfillment</p>
          </div>

          {/* Stat Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { icon: <ShoppingCart className="text-indigo-600" />, label: "Total Orders", value: analytics.total, sub: fmt(analytics.totalValue), badgeClass: "bg-indigo-50" },
              { icon: <Clock className="text-blue-600" />, label: "Open Orders", value: analytics.open, sub: fmt(analytics.openValue), badgeClass: "bg-blue-50" },
              { icon: <Truck className="text-amber-600" />, label: "In Process", value: analytics.inProcess, sub: "In fulfillment", badgeClass: "bg-amber-50" },
              { icon: <CheckCircle2 className="text-emerald-600" />, label: "Completed", value: analytics.completed, sub: "Invoiced", badgeClass: "bg-emerald-50" },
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
                  type="text" placeholder="Search by SO #, PO #, lead, or quote number…"
                  value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                />
              </div>
              <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                className="px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white">
                <option value="All">All Statuses</option>
                <option value="Open">Open</option>
                <option value="In Process">In Process</option>
                <option value="Completed">Completed</option>
                <option value="Rejected">Rejected</option>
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
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col bg-white rounded-xl border border-slate-200">
          <GridTableContainer className="border-0">
          <GridTableHeader>
            <GridTableTh>Sales Order #</GridTableTh>
            <GridTableTh>Lead / Customer</GridTableTh>
            <GridTableTh>Quote Ref</GridTableTh>
            <GridTableTh>PO Number</GridTableTh>
            <GridTableTh>Req. Delivery Date</GridTableTh>
            <GridTableTh className="text-right">Amount</GridTableTh>
            <GridTableTh className="text-center">Status</GridTableTh>
          </GridTableHeader>
          <GridTableTbody>
            {paginated.length === 0 ? (
              <tr>
                <td colSpan="7" className="px-6 py-16 text-center">
                  <div className="flex flex-col items-center gap-3 text-slate-400">
                    <ShoppingCart size={36} className="opacity-30" />
                    <p className="text-sm">
                      {searchTerm || statusFilter !== "All"
                        ? "No Sales Orders match your filters."
                        : "No Sales Orders yet. Convert an accepted quotation to create one."}
                    </p>
                  </div>
                </td>
              </tr>
            ) : paginated.map(so => {
              const lead = leads.find(l => l.id === so.leadId || l.name === so.leadName);
              return (
                <GridTableTr key={so.id} onClick={() => openDetail(so)}>
                  <GridTableTd>
                    <button onClick={() => openDetail(so)}
                      className="font-semibold text-indigo-600 hover:text-indigo-700 text-xs font-mono">
                      {so.salesOrderNumber}
                    </button>
                  </GridTableTd>
                  <GridTableTd>
                    <div className="flex items-center gap-1.5 truncate">
                      <div className="w-4 h-4 rounded bg-indigo-600 flex items-center justify-center text-white text-[8px] font-bold shrink-0">
                        {(so.leadName || "?").charAt(0).toUpperCase()}
                      </div>
                      <span className="font-semibold text-slate-900 truncate" title={so.leadName}>
                        {so.leadName || "—"}
                      </span>
                      {lead?.company && (
                        <span className="text-[10px] text-slate-500 truncate" title={lead.company}>
                          ({lead.company})
                        </span>
                      )}
                    </div>
                  </GridTableTd>
                  <GridTableTd>
                    <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-1.5 py-0.25 rounded border border-slate-200">
                      {so.quoteNumber || "—"}
                    </span>
                  </GridTableTd>
                  <GridTableTd className="text-xs text-slate-600">{so.purchaseOrderNumber || "—"}</GridTableTd>
                  <GridTableTd className="text-xs text-slate-500">{so.requestedDeliveryDate ? fmtDate(so.requestedDeliveryDate) : "—"}</GridTableTd>
                  <GridTableTd className="text-right font-semibold text-slate-900 text-xs tabular-nums">{fmt(so.total)}</GridTableTd>
                  <GridTableTd className="text-center">
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.25 text-[10px] font-semibold rounded border ${statusColor(so.status)}`}>
                      {statusIcon(so.status)}
                      <span>{so.status}</span>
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
            <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white hover:bg-slate-50 disabled:opacity-50">Previous</button>
            {Array.from({ length: totalPages }, (_, i) => (
              <button key={i} onClick={() => setCurrentPage(i + 1)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${currentPage === i + 1 ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white hover:bg-slate-50'}`}>{i + 1}</button>
            ))}
              <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}
                className="px-4 py-2 rounded-lg text-sm font-semibold border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed">
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sales Order Detail Modal */}
      {detailOpen && selected && (
        <SalesOrderModal
          order={selected}
          companyProfile={companyProfile}
          onClose={() => setDetailOpen(false)}
          onUpdateStatus={(status) => updateStatus(selected.id, status)}
          onConvertToInvoice={() => convertToInvoice(selected.id)}
          onDelete={() => deleteOrder(selected.id)}
          statusColor={statusColor}
          statusIcon={statusIcon}
          fmt={fmt}
          fmtDate={fmtDate}
          onSave={async () => {
            await fetchAll();
            try {
              const res = await api.get(`${API}/sales-orders/${selected.id}`);
              const lead = leads.find(l => l.id === selected.leadId || l.name === selected.leadName);
              setSelected({ ...res.data, lead });
            } catch (e) {
              console.error(e);
            }
          }}
        />
      )}
    </div>
  );
}

/* ── Sales Order Detail Modal ─────────────────────────────── */
function SalesOrderModal({ order, companyProfile, onClose, onUpdateStatus, onConvertToInvoice, onDelete, statusColor, statusIcon, fmt, fmtDate, onSave }) {
  const [tab, setTab] = useState("details");
  const lead = order.lead;

  const [isEditing, setIsEditing] = useState(false);
  const [editedOrderType, setEditedOrderType] = useState(order.orderType || "OR");
  const [editedReqDeliveryDate, setEditedReqDeliveryDate] = useState(order.requestedDeliveryDate || "");
  const [editedItems, setEditedItems] = useState(order.items || []);
  const [editedTax, setEditedTax] = useState(order.tax || 0);
  const [editedDiscount, setEditedDiscount] = useState(order.discount || 0);

  useEffect(() => {
    setEditedOrderType(order.orderType || "OR");
    setEditedReqDeliveryDate(order.requestedDeliveryDate || "");
    setEditedItems(order.items || []);
    setEditedTax(order.tax || 0);
    setEditedDiscount(order.discount || 0);
  }, [order]);

  const orderTypeDisplay = (type) => {
    return {
      OR: "OR (Standard Order)",
      FD: "FD (Delivery Free of Charge)",
      KB: "KB (Consignment Fill-up)",
      KE: "KE (Consignment Issue)"
    }[type] || `${type} (Standard Order)`;
  };

  const handleQtyChange = (itemId, newQty) => {
    setEditedItems(prev => prev.map(item => {
      if (item.id === itemId) {
        const qty = parseInt(newQty) || 0;
        return { ...item, quantity: qty, total: qty * item.price };
      }
      return item;
    }));
  };

  const subtotal = useMemo(() => {
    return editedItems.reduce((acc, item) => acc + (item.total || 0), 0);
  }, [editedItems]);

  const taxAmount = useMemo(() => {
    return (subtotal * (editedTax || 0)) / 100;
  }, [subtotal, editedTax]);

  const total = useMemo(() => {
    return subtotal + taxAmount - (editedDiscount || 0);
  }, [subtotal, taxAmount, editedDiscount]);

  const handleSave = async () => {
    try {
      await api.patch(`${API}/sales-orders/${order.id}`, {
        orderType: editedOrderType,
        requestedDeliveryDate: editedReqDeliveryDate,
        tax: Number(editedTax),
        discount: Number(editedDiscount),
        items: editedItems.map(item => ({
          id: item.id,
          quantity: item.quantity
        }))
      });
      setIsEditing(false);
      if (onSave) await onSave();
    } catch (e) {
      showError(e, "Error saving sales order updates");
    }
  };

  const handleCancel = () => {
    setEditedOrderType(order.orderType || "OR");
    setEditedReqDeliveryDate(order.requestedDeliveryDate || "");
    setEditedItems(order.items || []);
    setEditedTax(order.tax || 0);
    setEditedDiscount(order.discount || 0);
    setIsEditing(false);
  };

  const handleDownloadPdf = async () => {
    try {
      await downloadPdf(`/api/sales-orders/${order.id}/pdf`, `SalesOrder_${order.salesOrderNumber}.pdf`);
    } catch (e) {
      showError(e, "Error downloading PDF");
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={`Sales Order: ${order.salesOrderNumber}`}
      subtitle={`Order Document OR • Sold to ${order.leadName || "Customer"}`}
      size="xl"
      maxHeightClass="max-h-[96vh]"
      contentScrollable={false}
      contentPaddingClass="p-0"
      contentClassName="flex flex-col bg-slate-50/70"
      actions={
        <div className="flex gap-3">
          {isEditing ? (
            <>
              <button
                onClick={handleSave}
                className="h-12 px-6 bg-indigo-600 text-white rounded-lg text-[10px] font-black uppercase tracking-[0.2em] shadow-md shadow-indigo-200 hover:bg-indigo-700 transition-all flex items-center gap-2"
              >
                Save
              </button>
              <button
                onClick={handleCancel}
                className="h-12 px-5 bg-white border border-slate-200 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] text-slate-600 hover:bg-slate-50 transition-all"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              {order.status !== "Completed" && order.status !== "Rejected" && (
                <button
                  onClick={() => setIsEditing(true)}
                  className="h-12 px-5 bg-white border border-slate-200 text-indigo-600 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] hover:bg-indigo-50/50 hover:border-indigo-200 transition-all flex items-center gap-2"
                >
                  Edit
                </button>
              )}
              <button
                onClick={handleDownloadPdf}
                className="h-12 px-5 bg-white border border-slate-200 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] text-slate-600 hover:bg-slate-50 transition-all flex items-center gap-2 shadow-sm"
                title="Download PDF Confirmation"
              >
                <Download size={14} strokeWidth={2.5} /> PDF
              </button>
              {order.status === "Open" && (
                <button
                  onClick={() => onUpdateStatus("In Process")}
                  className="h-12 px-4 bg-amber-500 text-white rounded-lg text-[10px] font-black uppercase tracking-[0.2em] hover:bg-amber-600 transition-all"
                >
                  In Process
                </button>
              )}
              {order.status !== "Completed" && order.status !== "Rejected" && (
                <button
                  onClick={onConvertToInvoice}
                  className="h-12 px-6 bg-indigo-600 text-white rounded-lg text-[10px] font-black uppercase tracking-[0.2em] shadow-md shadow-indigo-200 hover:bg-indigo-700 transition-all flex items-center gap-2"
                >
                  <Receipt size={14} /> Create Invoice
                </button>
              )}
              <button
                onClick={onDelete}
                className="h-12 px-4 bg-rose-50 text-rose-600 border border-rose-200 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] hover:bg-rose-100 transition-all flex items-center gap-1.5"
              >
                <Trash2 size={13} /> Delete
              </button>
            </>
          )}
          <div className={`h-12 px-4 inline-flex items-center gap-1.5 rounded-lg border text-[10px] font-black uppercase tracking-[0.2em] ${statusColor(order.status)} bg-white shadow-sm`}>
            {statusIcon(order.status)}
            {order.status}
          </div>
        </div>
      }
    >
      <div className="flex flex-col h-full min-h-0">
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-8 border-b border-slate-100 flex gap-8 bg-white flex-shrink-0">
            {[
              { id: "details", label: "Header & Item Data" },
              { id: "sap-preview", label: "Document Overview" },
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

          <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50/40 p-6">
            {tab === "details" ? (
              <div className="max-w-6xl mx-auto space-y-6">
                {/* SAP Header Fields Block */}
                <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2 border-b pb-2.5">
                    <FileText size={14} className="text-indigo-600" />
                    Header Data
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-y-6 gap-x-8 text-sm">
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 bg-slate-100 rounded-lg text-slate-500 shrink-0 mt-0.5">
                        <Hash size={13} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Sales Order Number</p>
                        <p className="font-bold text-slate-900 font-mono text-xs">{order.salesOrderNumber}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 bg-slate-100 rounded-lg text-slate-500 shrink-0 mt-0.5">
                        <Briefcase size={13} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Order Type</p>
                        {isEditing ? (
                          <select
                            value={editedOrderType}
                            onChange={(e) => setEditedOrderType(e.target.value)}
                            className="max-w-[220px] w-full h-8 px-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500 bg-white focus:outline-none mt-0.5"
                          >
                            <option value="OR">OR (Standard Order)</option>
                            <option value="FD">FD (Delivery Free of Charge)</option>
                            <option value="KB">KB (Consignment Fill-up)</option>
                            <option value="KE">KE (Consignment Issue)</option>
                          </select>
                        ) : (
                          <p className="font-bold text-slate-900 text-xs">{orderTypeDisplay(order.orderType || "OR")}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 bg-slate-100 rounded-lg text-slate-500 shrink-0 mt-0.5">
                        <Calendar size={13} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Document Date</p>
                        <p className="font-bold text-slate-900 text-xs">{fmtDate(order.createdAt)}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 bg-slate-100 rounded-lg text-slate-500 shrink-0 mt-0.5">
                        <Hash size={13} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Purchase Order (PO) #</p>
                        <p className="font-semibold text-slate-800 text-xs">{order.purchaseOrderNumber || "—"}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 bg-slate-100 rounded-lg text-slate-500 shrink-0 mt-0.5">
                        <Calendar size={13} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">PO Date</p>
                        <p className="font-semibold text-slate-800 text-xs">{order.purchaseOrderDate ? fmtDate(order.purchaseOrderDate) : "—"}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 bg-slate-100 rounded-lg text-slate-500 shrink-0 mt-0.5">
                        <Truck size={13} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Req. Delivery Date</p>
                        {isEditing ? (
                          <input
                            type="date"
                            value={editedReqDeliveryDate}
                            onChange={(e) => setEditedReqDeliveryDate(e.target.value)}
                            className="max-w-[220px] w-full h-8 px-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500 bg-white focus:outline-none mt-0.5"
                          />
                        ) : (
                          <p className="font-semibold text-slate-800 text-xs">{order.requestedDeliveryDate ? fmtDate(order.requestedDeliveryDate) : "—"}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 bg-slate-100 rounded-lg text-slate-500 shrink-0 mt-0.5">
                        <Globe size={13} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Sales Org / Distr. Channel / Division</p>
                        <p className="font-semibold text-slate-800 text-xs">{order.salesOrganization} / {order.distributionChannel} / {order.division}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 bg-slate-100 rounded-lg text-slate-500 shrink-0 mt-0.5">
                        <IndianRupee size={13} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Payment Terms</p>
                        <p className="font-semibold text-slate-800 text-xs">{order.paymentTerms || "—"}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 bg-slate-100 rounded-lg text-slate-500 shrink-0 mt-0.5">
                        <Globe size={13} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Incoterms</p>
                        <p className="font-semibold text-slate-800 text-xs">{order.incoterms || "—"}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Partners & Shipping */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-3.5 flex items-center gap-2 border-b pb-1.5">
                      <User size={13} className="text-blue-600" />
                      Sold-to Party (Client)
                    </h4>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center gap-2 text-slate-800">
                        <span className="font-bold text-slate-900">{order.leadName}</span>
                      </div>
                      {lead?.company && (
                        <div className="flex items-center gap-2 text-slate-600">
                          <Building2 size={13} className="text-slate-400" />
                          <span>{lead.company}</span>
                        </div>
                      )}
                      {lead?.email && (
                        <div className="flex items-center gap-2 text-slate-600">
                          <Mail size={13} className="text-slate-400" />
                          <span className="font-mono">{lead.email}</span>
                        </div>
                      )}
                      {lead?.phone && (
                        <div className="flex items-center gap-2 text-slate-600">
                          <Phone size={13} className="text-slate-400" />
                          <span>{lead.phone}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-3.5 flex items-center gap-2 border-b pb-1.5">
                      <Truck size={13} className="text-indigo-600" />
                      Ship-to Party / Contact
                    </h4>
                    <div className="space-y-2 text-xs text-slate-600">
                      <div className="flex items-start gap-2">
                        <User size={13} className="text-slate-400 mt-0.5" />
                        <div>
                          <p className="font-bold text-slate-900">Contact: {order.contactPerson || "—"}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <Globe size={13} className="text-slate-400 mt-0.5" />
                        <div>
                          <p className="text-slate-600 font-sans leading-relaxed"><b>Address:</b> {order.shippingAddress || "—"}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Item Overview Table (SAP style) */}
                <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-3 flex items-center gap-2 border-b pb-2">
                    <ShoppingCart size={14} className="text-indigo-600" />
                    Item Overview
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left text-slate-500 border border-slate-200">
                      <thead className="bg-slate-100 text-slate-700 uppercase font-mono border-b">
                        <tr>
                          <th className="px-4 py-3">Item</th>
                          <th className="px-4 py-3">Material Description</th>
                          <th className="px-4 py-3 text-right">Order Qty</th>
                          <th className="px-4 py-3">UoM</th>
                          <th className="px-4 py-3 text-right">Net Price</th>
                          <th className="px-4 py-3">Plant</th>
                          <th className="px-4 py-3">Shipping Point</th>
                          <th className="px-4 py-3 text-right">Net Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y border-b">
                        {editedItems?.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/50 bg-white">
                            <td className="px-4 py-3 font-semibold font-mono text-slate-900">{item.itemNumber}</td>
                            <td className="px-4 py-3">
                              <p className="font-bold text-slate-900">{item.name}</p>
                              {item.description && <p className="text-slate-400 mt-0.5">{item.description}</p>}
                              {item.matched_variant_code && (
                                <p className="text-[10px] font-mono font-semibold text-indigo-600 mt-0.5 bg-indigo-50 inline-block px-1 rounded">
                                  Variant: {item.matched_variant_code}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                              {isEditing ? (
                                <input
                                  type="number"
                                  min="1"
                                  value={item.quantity}
                                  onChange={(e) => handleQtyChange(item.id, e.target.value)}
                                  className="w-20 h-8 px-2 text-right border border-slate-200 rounded text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-indigo-500 bg-white inline-block focus:outline-none"
                                />
                              ) : (
                                item.quantity
                              )}
                            </td>
                            <td className="px-4 py-3 font-medium">{item.uom}</td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums">{fmt(item.price)}</td>
                            <td className="px-4 py-3 font-semibold font-mono">{item.plant}</td>
                            <td className="px-4 py-3 font-semibold font-mono">{item.shippingPoint}</td>
                            <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">{fmt(item.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Conditions Pricing block */}
                <div className="bg-slate-50 rounded-lg border border-slate-200 p-6 shadow-sm max-w-md ml-auto">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-3 border-b pb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Receipt size={14} className="text-indigo-600" />
                      Pricing Summary (Conditions)
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">Currency: INR</span>
                  </h3>
                  <table className="w-full text-xs leading-6">
                    <tbody>
                      <tr>
                        <td className="text-slate-500 font-medium">Subtotal (Gross Value)</td>
                        <td className="text-right font-semibold text-slate-800">{fmt(subtotal)}</td>
                      </tr>
                      <tr>
                        <td className="text-slate-500 font-medium flex items-center justify-between gap-4">
                          <span>Tax Rate (%)</span>
                          {isEditing ? (
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.1"
                              value={editedTax}
                              onChange={(e) => setEditedTax(e.target.value)}
                              className="w-16 h-7 px-1 text-right border border-slate-200 rounded text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-indigo-500 bg-white focus:outline-none"
                            />
                          ) : (
                            <span className="text-[10px] font-bold text-slate-400">({editedTax}%)</span>
                          )}
                        </td>
                        <td className="text-right font-semibold text-slate-800">{fmt(taxAmount)}</td>
                      </tr>
                      {(isEditing || editedDiscount > 0) && (
                        <tr>
                          <td className="text-slate-500 font-medium flex items-center justify-between gap-4 pt-1">
                            <span>Discount (INR)</span>
                            {isEditing ? (
                              <input
                                type="number"
                                min="0"
                                step="1"
                                value={editedDiscount}
                                onChange={(e) => setEditedDiscount(e.target.value)}
                                className="w-20 h-7 px-1 text-right border border-slate-200 rounded text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-indigo-500 bg-white focus:outline-none"
                              />
                            ) : null}
                          </td>
                          <td className="text-right font-semibold text-rose-600">
                            -{fmt(editedDiscount)}
                          </td>
                        </tr>
                      )}
                      <tr className="border-t border-slate-200 pt-2 font-bold text-sm">
                        <td className="text-indigo-700 pt-2">Net Sales Value</td>
                        <td className="text-right text-indigo-700 font-black pt-2">{fmt(total)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* SAP Preview Tab */
              <div className="max-w-4xl mx-auto bg-white border border-slate-300 shadow-xl p-10 font-sans text-slate-800">
                <div className="flex justify-between items-start border-b-2 border-slate-900 pb-5 mb-6">
                  <div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">SALES DOCUMENT</h2>
                    <p className="text-xs font-bold font-mono text-slate-400">ORDER CATEGORY: STANDARD ORDER (OR)</p>
                  </div>
                  <div className="text-right">
                    <h3 className="text-lg font-extrabold text-slate-800">{companyProfile?.name || "BOPP PACKAGING LLP"}</h3>
                    <p className="text-xs text-slate-500 max-w-xs ml-auto leading-relaxed">{companyProfile?.address}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-8 mb-8 text-xs leading-relaxed">
                  <div>
                    <h4 className="font-bold text-slate-900 uppercase border-b pb-1 mb-2">Sold-to Party</h4>
                    <p className="font-semibold text-slate-800">{order.leadName}</p>
                    {lead?.company && <p className="text-slate-500">{lead.company}</p>}
                    <p className="text-slate-600 mt-2"><b>Deliver To Address:</b> {order.shippingAddress || "Not specified"}</p>
                    <p className="text-slate-600"><b>Contact Attn.:</b> {order.contactPerson || "Not specified"}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-y-2 gap-x-4 border-l pl-8">
                    <span className="font-bold text-slate-500">Sales Order #</span>
                    <span className="font-bold font-mono text-slate-950">{order.salesOrderNumber}</span>

                    <span className="font-bold text-slate-500">Document Date</span>
                    <span className="font-medium text-slate-800">{fmtDate(order.createdAt)}</span>

                    <span className="font-bold text-slate-500">PO Number / Date</span>
                    <span className="font-medium text-slate-800">{order.purchaseOrderNumber || "—"} / {order.purchaseOrderDate || "—"}</span>

                    <span className="font-bold text-slate-500">Req. Del. Date</span>
                    <span className="font-medium text-slate-800">{order.requestedDeliveryDate ? fmtDate(order.requestedDeliveryDate) : "—"}</span>

                    <span className="font-bold text-slate-500">Payment Terms</span>
                    <span className="font-medium text-slate-800">{order.paymentTerms || "—"}</span>

                    <span className="font-bold text-slate-500">Incoterms</span>
                    <span className="font-medium text-slate-800">{order.incoterms || "—"}</span>
                  </div>
                </div>

                {/* Line Items Overview */}
                <table className="w-full text-xs text-left border border-slate-300 border-collapse mb-8">
                  <thead>
                    <tr className="bg-slate-900 text-white font-mono uppercase text-[10px]">
                      <th className="border border-slate-300 px-3 py-2">Item</th>
                      <th className="border border-slate-300 px-3 py-2 w-[45%]">Description</th>
                      <th className="border border-slate-300 px-3 py-2 text-right">Order Qty</th>
                      <th className="border border-slate-300 px-3 py-2">UoM</th>
                      <th className="border border-slate-300 px-3 py-2 text-right">Net Price</th>
                      <th className="border border-slate-300 px-3 py-2">Plant</th>
                      <th className="border border-slate-300 px-3 py-2 text-right">Net Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items?.map((item) => (
                      <tr key={item.id}>
                        <td className="border border-slate-300 px-3 py-2 font-mono font-semibold text-center">{item.itemNumber}</td>
                        <td className="border border-slate-300 px-3 py-2">
                          <p className="font-bold">{item.name}</p>
                          {item.description && <p className="text-slate-400 text-[10px] mt-0.5">{item.description}</p>}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right font-semibold tabular-nums">{item.quantity}</td>
                        <td className="border border-slate-300 px-3 py-2 text-center">{item.uom}</td>
                        <td className="border border-slate-300 px-3 py-2 text-right font-semibold tabular-nums">{fmt(item.price)}</td>
                        <td className="border border-slate-300 px-3 py-2 font-mono text-center">{item.plant}</td>
                        <td className="border border-slate-300 px-3 py-2 text-right font-bold tabular-nums">{fmt(item.total)}</td>
                      </tr>
                    ))}
                    {/* Totals */}
                    <tr>
                      <td colSpan="5" className="border-0"></td>
                      <td className="border border-slate-300 px-3 py-1.5 font-bold bg-slate-50">Subtotal:</td>
                      <td className="border border-slate-300 px-3 py-1.5 text-right font-bold tabular-nums">{fmt(order.subtotal)}</td>
                    </tr>
                    <tr>
                      <td colSpan="5" className="border-0"></td>
                      <td className="border border-slate-300 px-3 py-1.5 font-bold bg-slate-50">Tax ({order.tax}%):</td>
                      <td className="border border-slate-300 px-3 py-1.5 text-right font-bold tabular-nums">{fmt((order.subtotal * order.tax) / 100)}</td>
                    </tr>
                    {order.discount > 0 && (
                      <tr>
                        <td colSpan="5" className="border-0"></td>
                        <td className="border border-slate-300 px-3 py-1.5 font-bold bg-slate-50">Discount:</td>
                        <td className="border border-slate-300 px-3 py-1.5 text-right font-bold text-rose-600 tabular-nums">-{fmt(order.discount)}</td>
                      </tr>
                    )}
                    <tr className="font-bold text-sm bg-indigo-50">
                      <td colSpan="5" className="border-0"></td>
                      <td className="border border-slate-300 px-3 py-2 font-black text-indigo-700">Net Value:</td>
                      <td className="border border-slate-300 px-3 py-2 text-right font-black text-indigo-700 tabular-nums">{fmt(order.total)}</td>
                    </tr>
                  </tbody>
                </table>

                {order.notes && (
                  <div className="border border-slate-300 p-4 text-xs bg-slate-50/50 rounded">
                    <h5 className="font-bold text-slate-800 mb-1">Trade Terms & Notes:</h5>
                    <p className="whitespace-pre-line text-slate-600 leading-relaxed">{order.notes}</p>
                  </div>
                )}
                
                <p className="mt-12 text-center text-[10px] text-slate-400 border-t pt-4">
                  Document replication. System generated document verification not required.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
