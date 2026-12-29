import { GridTableContainer, GridTableTh } from "@/shared/design/EnterpriseGrid.jsx";
import { ManagedForm } from "@/shared/ui/forms/FormPatterns.jsx";
import { PageHeader } from "@/shared/ui/layout/PageShell.jsx";
import React, { useEffect, useState, useMemo } from "react";
import { motion as Motion } from "framer-motion";
import { spring } from "@/shared/motion/motion.js";
import {
  Package,
  AlertTriangle,
  ArrowUpDown,
  Search,
  Plus,
  History,
  X,
  Download,
  ShoppingBag,
  CheckCircle,
} from "lucide-react";
import { inventoryApi } from "../api/inventoryApi";
import StatCard from "@/shared/ui/cards/StatCard.jsx";
import ErrorBanner from "@/shared/ui/feedback/ErrorBanner.jsx";

function OrderItems({ items = [] }) {
  if (!items.length) return <span className="text-ink-muted">No items</span>;
  const preview = items.slice(0, 2);
  const label = (item) => item.material_code || item.material_name || "Material";
  return (
    <div className="max-w-xs min-w-40 text-label text-ink-secondary">
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {preview.map((item, index) => (
          <span key={item.id ?? index} className="break-words">
            {label(item)} <span className="text-ink-muted">({item.quantity})</span>
          </span>
        ))}
      </div>
      {items.length > preview.length && (
        <details className="mt-1">
          <summary className="cursor-pointer text-highlight-strong font-medium focus-visible:outline-2">
            Show {items.length - preview.length} more
          </summary>
          <ul className="mt-1 space-y-1">
            {items.slice(preview.length).map((item, index) => (
              <li key={item.id ?? index} className="break-words">
                {label(item)} <span className="text-ink-muted">({item.quantity})</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export default function InventoryPage() {
  const [items, setItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [activeTab, setActiveTab] = useState("stock");
  const [adjustModal, setAdjustModal] = useState(null);
  const [form, setForm] = useState({
    transaction_type: "IN",
    quantity: "",
    reorder_level: "",
    warehouse_location: "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [stockData, txData, poData] = await Promise.all([
        inventoryApi.list(),
        inventoryApi.transactions(),
        inventoryApi.listPurchaseOrders(),
      ]);
      setItems(stockData);
      setTransactions(txData);
      setPurchaseOrders(poData);
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to load inventory data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      const matchesType =
        typeFilter === "ALL" || i.material_type === typeFilter;
      const matchesLowStock = !lowStockOnly || i.is_low_stock;
      const matchesSearch =
        !q ||
        i.material_code?.toLowerCase().includes(q) ||
        i.material_name?.toLowerCase().includes(q) ||
        i.warehouse_location?.toLowerCase().includes(q);
      return matchesType && matchesLowStock && matchesSearch;
    });
  }, [items, search, typeFilter, lowStockOnly]);

  const exportCsv = () => {
    const headers = ["Code", "Name", "Type", "Available", "Reserved", "Free Stock", "Reorder Level", "UOM", "Status"];
    const rows = filteredItems.map((i) => [
      i.material_code,
      `"${(i.material_name || "").replace(/"/g, '""')}"`,
      i.material_type,
      i.quantity_available,
      i.quantity_reserved,
      i.free_stock,
      i.reorder_level,
      i.base_uom,
      i.is_low_stock ? "Low Stock" : "In Stock",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inventory-stock-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateLowStockPO = async () => {
    const lowItems = items.filter((i) => i.is_low_stock);
    if (lowItems.length === 0) return;
    try {
      await inventoryApi.createPurchaseOrder({
        supplier_name: "Default Supplier",
        notes: "Auto-generated for low-stock items",
        items: lowItems.map((i) => ({
          material_id: i.material_id,
          quantity: Math.max(10, (i.reorder_level || 10) * 2 - i.free_stock),
          unit_cost: 0,
        })),
      });
      setActiveTab("po");
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to create Purchase Order");
    }
  };

  const handleReceivePO = async (poId) => {
    try {
      await inventoryApi.receivePurchaseOrder(poId);
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to receive Purchase Order");
    }
  };

  const lowStockCount = useMemo(
    () => items.filter((i) => i.is_low_stock).length,
    [items]
  );

  const openAdjust = (item) => {
    setError("");
    setAdjustModal(item);
    setForm({
      transaction_type: "IN",
      quantity: "",
      reorder_level: String(item.reorder_level ?? 0),
      warehouse_location: item.warehouse_location || "",
      notes: "",
    });
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustModal) return;
    setSubmitting(true);
    setError("");
    try {
      await inventoryApi.adjust({
        material_id: adjustModal.material_id,
        transaction_type: form.transaction_type,
        quantity: Number(form.quantity),
        reorder_level:
          form.reorder_level !== "" ? Number(form.reorder_level) : undefined,
        warehouse_location: form.warehouse_location || undefined,
        notes: form.notes || undefined,
      });
      setAdjustModal(null);
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to adjust stock");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <PageHeader
        section="Manufacturing ERP"
        title="Inventory & Stock"
        subtitle="Track live material stock, reservations, and inward/outward movements"
        actions={<div
          role="tablist"
          aria-label="Inventory sections"
          onKeyDown={(e) => {
            const order = ["stock", "transactions", "po"];
            const idx = order.indexOf(activeTab);
            if (e.key === "ArrowRight") {
              e.preventDefault();
              setActiveTab(order[(idx + 1) % order.length]);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              setActiveTab(order[(idx - 1 + order.length) % order.length]);
            }
          }}
          className="flex gap-1 overflow-x-auto border-b border-line self-start sm:self-auto"
        >
          {[
            { id: "stock", label: "Stock Levels", icon: Package },
            { id: "transactions", label: "Transactions", icon: History },
            { id: "po", label: `Purchase Orders (${purchaseOrders.length})`, icon: ShoppingBag },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex h-10 items-center gap-1.5 whitespace-nowrap px-3 text-body font-medium transition-colors cursor-pointer ${
                  selected ? "text-ink" : "text-ink-muted hover:text-ink"
                }`}
              >
                <TabIcon size={15} />
                {tab.label}
                {selected && (
                  <Motion.span
                    layoutId="inventory-tab-indicator"
                    transition={spring.snappy}
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-accent"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 max-xl:[&>*:last-child]:col-span-2">
        <StatCard label="Tracked Materials" value={items.length} icon={<Package />} tone="neutral" />
        <StatCard label="Low Stock Alerts" value={lowStockCount} icon={<AlertTriangle />} tone={lowStockCount > 0 ? "warning" : "neutral"} />
        <StatCard label="Recent Movements" value={transactions.length} icon={<History />} tone="neutral" />
      </div>

      <ErrorBanner message={error} onRetry={loadData} />

      {activeTab === "stock" ? (
        <div className="bg-surface border border-line rounded-card overflow-hidden">
          <div className="p-4 border-b border-line flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="inline-flex items-center bg-sunken border border-line rounded-control p-1 self-start">
              {[
                { key: "ALL", label: "ALL RECORDS" },
                { key: "RM", label: "RAW (RM)" },
                { key: "SF", label: "SEMI (SF)" },
                { key: "FG", label: "FINAL (FG)" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setTypeFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-chip text-label font-semibold transition-colors ${
                    typeFilter === tab.key
                      ? "bg-nav-active text-on-nav-active"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setLowStockOnly(!lowStockOnly)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                  lowStockOnly
                    ? "bg-rose-50 border-rose-200 text-rose-700"
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <AlertTriangle size={13} />
                Low Stock Only
              </button>

              <button
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-card text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition"
              >
                <Download size={13} />
                Export CSV
              </button>

              {lowStockCount > 0 && (
                <button
                  onClick={handleCreateLowStockPO}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-brand text-on-brand hover:bg-brand-hover transition"
                >
                  <ShoppingBag size={13} />
                  Create Low-Stock PO
                </button>
              )}

              <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 md:w-64">
                <Search size={15} className="text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search code, name, warehouse..."
                  className="w-full text-sm bg-transparent outline-none text-slate-700"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
            <GridTableContainer tableId="inventory-stock" className="manufacturing-grid border-0 rounded-none">
              <thead className="bg-sunken text-ink-secondary text-label sticky top-0 z-10">
                <tr>
                  <GridTableTh>Code</GridTableTh>
                  <GridTableTh>Material</GridTableTh>
                  <GridTableTh>Type</GridTableTh>
                  <GridTableTh className="text-right">Available</GridTableTh>
                  <GridTableTh className="text-right">Reserved</GridTableTh>
                  <GridTableTh className="text-right">Free Stock</GridTableTh>
                  <GridTableTh className="text-right">Reorder Level</GridTableTh>
                  <GridTableTh>Status</GridTableTh>
                  <GridTableTh className="text-left">Action</GridTableTh>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                      Loading inventory...
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                      No materials found.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-ice">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                        {item.material_code}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {item.material_name || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {item.material_type}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {item.quantity_available} {item.base_uom}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-amber-600">
                        {item.quantity_reserved} {item.base_uom}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-slate-900">
                        {item.free_stock} {item.base_uom}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-500">
                        {item.reorder_level} {item.base_uom}
                      </td>
                      <td className="px-4 py-3">
                        {item.is_low_stock ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700">
                            <AlertTriangle size={12} /> Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                            In Stock
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => openAdjust(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 rounded-md transition"
                        >
                          <ArrowUpDown size={13} /> Adjust
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </GridTableContainer>
          </div>
        </div>
      ) : activeTab === "transactions" ? (
        <div className="bg-white border border-slate-200 rounded-card overflow-hidden">
          <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
            <GridTableContainer tableId="inventory-transactions" className="manufacturing-grid border-0 rounded-none">
              <thead className="bg-sunken text-ink-secondary text-label sticky top-0 z-10">
                <tr>
                  <GridTableTh>Date</GridTableTh>
                  <GridTableTh>Material</GridTableTh>
                  <GridTableTh>Type</GridTableTh>
                  <GridTableTh className="text-right">Quantity</GridTableTh>
                  <GridTableTh>Reference</GridTableTh>
                  <GridTableTh>Notes</GridTableTh>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      No stock movements recorded yet.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-ice">
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(tx.created_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {tx.material_code}{" "}
                        <span className="text-slate-400 font-normal">
                          {tx.material_name}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">
                          {tx.transaction_type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold">
                        {tx.quantity}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {tx.reference_type || "MANUAL"}
                        {tx.reference_id ? ` #${tx.reference_id}` : ""}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {tx.notes || "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </GridTableContainer>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-card overflow-hidden">
          <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
            <GridTableContainer tableId="inventory-orders" className="manufacturing-grid border-0 rounded-none">
              <thead className="bg-sunken text-ink-secondary text-label sticky top-0 z-10">
                <tr>
                  <GridTableTh>PO Number</GridTableTh>
                  <GridTableTh>Supplier</GridTableTh>
                  <GridTableTh>Items</GridTableTh>
                  <GridTableTh>Status</GridTableTh>
                  <GridTableTh>Created</GridTableTh>
                  <GridTableTh className="text-left">Action</GridTableTh>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchaseOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      No purchase orders yet. Use "Create Low-Stock PO" when stock is low.
                    </td>
                  </tr>
                ) : (
                  purchaseOrders.map((po) => (
                    <tr key={po.id} className="hover:bg-ice">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                        {po.po_number}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{po.supplier_name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <OrderItems items={po.items || []} />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            po.status === "RECEIVED"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {po.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(po.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {po.status !== "RECEIVED" && (
                          <button
                            onClick={() => handleReceivePO(po.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition"
                          >
                            <CheckCircle size={13} /> Mark Received
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </GridTableContainer>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {adjustModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-card shadow-raised w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                Adjust Stock — {adjustModal.material_code}
              </h2>
              <button
                onClick={() => setAdjustModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <ManagedForm onSubmit={handleAdjustSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Movement Type
                </label>
                <select
                  value={form.transaction_type}
                  onChange={(e) =>
                    setForm({ ...form, transaction_type: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="IN">Stock In (+)</option>
                  <option value="OUT">Stock Out (-)</option>
                  <option value="RESERVE">Reserve for Order</option>
                  <option value="RELEASE">Release Reservation</option>
                  <option value="ADJUST">Set Exact Available</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Quantity ({adjustModal.base_uom})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  required
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Reorder Level
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={form.reorder_level}
                    onChange={(e) =>
                      setForm({ ...form, reorder_level: e.target.value })
                    }
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Warehouse
                  </label>
                  <input
                    type="text"
                    value={form.warehouse_location}
                    onChange={(e) =>
                      setForm({ ...form, warehouse_location: e.target.value })
                    }
                    placeholder="e.g. Rack A-1"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional reason or reference"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustModal(null)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-brand text-on-brand rounded-control hover:bg-brand-hover disabled:opacity-50"
                >
                  <Plus size={14} />
                  {submitting ? "Saving..." : "Save Adjustment"}
                </button>
              </div>
            </ManagedForm>
          </div>
        </div>
      )}
    </div>
  );
}
