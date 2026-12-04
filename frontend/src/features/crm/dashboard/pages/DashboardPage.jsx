import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/shared/api/httpClient.js";
import { formatCurrency, formatShortDate } from "@/shared/lib/formatters.js";
import {
  Users, Megaphone, FileText, TrendingUp,
  Plus, ArrowUpRight, RefreshCw, ChevronRight,
  CheckCircle2, AlertTriangle, Calendar, Activity,
  DollarSign, BarChart3, Target, Clock
} from "lucide-react";


const API = "/api";

/* ─────────────────────────────────────────────
   Helpers
───────────────────────────────────────────── */
const fmt = (n) =>
  formatCurrency(n, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmtDate = (d) => formatShortDate(d);

const STATUS_STYLES = {
  Draft:    "bg-slate-100 text-slate-600",
  Sent:     "bg-sky-50 text-sky-700",
  Viewed:   "bg-violet-50 text-violet-700",
  Accepted: "bg-emerald-50 text-emerald-700",
  Rejected: "bg-rose-50 text-rose-600",
  Expired:  "bg-amber-50 text-amber-700",
};

const PIPELINE_COLORS = {
  New:         "#6366f1",
  Contacted:   "#8b5cf6",
  Qualified:   "#a78bfa",
  Negotiation: "#f59e0b",
  Won:         "#10b981",
  Lost:        "#f43f5e",
};

/* ─────────────────────────────────────────────
   Loading Skeleton
───────────────────────────────────────────── */
function DashboardSkeleton() {
  return (
    <div className="h-full bg-slate-50 p-6 flex flex-col gap-6 animate-pulse">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-5">
        <div className="space-y-2">
          <div className="h-3 w-20 bg-slate-200 rounded" />
          <div className="h-6 w-44 bg-slate-200 rounded" />
          <div className="h-2.5 w-32 bg-slate-100 rounded" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 bg-slate-200 rounded-md" />
          <div className="h-9 w-28 bg-slate-200 rounded-md" />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <div className="h-2.5 w-24 bg-slate-100 rounded" />
            <div className="h-7 w-20 bg-slate-200 rounded" />
            <div className="h-2.5 w-28 bg-slate-100 rounded" />
          </div>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-3 gap-5 flex-1">
        <div className="col-span-2 space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg h-72" />
          <div className="bg-white border border-slate-200 rounded-lg h-44" />
        </div>
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg h-64" />
          <div className="bg-white border border-slate-200 rounded-lg h-48" />
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Main Page
───────────────────────────────────────────── */
export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const navigate = useNavigate();

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await api.get(`${API}/dashboard/summary`);
      setData(res.data);
      setLastUpdated(new Date());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) return <DashboardSkeleton />;

  const stats       = data?.stats       || {};
  const funnel      = data?.funnel      || [];
  const campaigns   = data?.campaigns   || {};
  const quotes      = data?.recentQuotes || [];
  const leads       = data?.recentLeads  || [];
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const tasks       = (data?.tasks || []).filter(
    (t) => t.nextFollowUpDate && new Date(t.nextFollowUpDate) >= startOfToday
  );

  const maxFunnelCount = Math.max(...funnel.map((s) => s.count), 1);

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  const lastUpdatedStr = lastUpdated
    ? lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div
      className="h-full bg-slate-50 flex flex-col overflow-y-auto"
      style={{ scrollbarWidth: "thin", scrollbarColor: "#cbd5e1 transparent" }}
    >
      <div className="max-w-[1600px] mx-auto w-full px-6 pt-6 pb-10 flex flex-col gap-6">

        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <p className="text-[11px] font-semibold text-indigo-600 uppercase tracking-widest mb-1">
              Operations
            </p>
            <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
              Dashboard
            </h1>
            <p className="text-xs text-slate-400 mt-0.5 font-medium">{dateStr}</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {lastUpdatedStr && (
              <span className="text-[11px] text-slate-400 font-medium hidden sm:block mr-1">
                Updated {lastUpdatedStr}
              </span>
            )}
            <button
              onClick={() => fetchData(true)}
              disabled={refreshing}
              className="h-9 px-3 bg-white border border-slate-200 text-slate-500 hover:text-slate-700 hover:border-slate-300 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
              Refresh
            </button>
            <button
              onClick={() => navigate("/leads")}
              className="h-9 px-4 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.5} /> Add Lead
            </button>
            <button
              onClick={() => navigate("/quotations")}
              className="h-9 px-4 bg-indigo-600 text-white hover:bg-indigo-700 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.5} /> New Quotation
            </button>
          </div>
        </div>

        {/* ── KPI Strip ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            label="Total Sales Leads"
            value={stats.totalLeads ?? "—"}
            sub={`${stats.newLeads ?? 0} new, awaiting contact`}
            icon={Users}
            onClick={() => navigate("/leads")}
            accentColor="indigo"
          />
          <KpiCard
            label="Active Campaigns"
            value={stats.activeCampaigns ?? "—"}
            sub={`${stats.totalCampaigns ?? 0} total campaigns`}
            icon={Megaphone}
            onClick={() => navigate("/campaigns")}
            accentColor="violet"
          />
          <KpiCard
            label="Pending Quotations"
            value={stats.pendingQuotes ?? "—"}
            sub={`${(stats.conversionRate ?? 0).toFixed(0)}% historic conversion`}
            icon={FileText}
            onClick={() => navigate("/quotations")}
            accentColor="amber"
          />
          <KpiCard
            label="Revenue Closed"
            value={fmt(stats.acceptedValue)}
            sub={`${stats.acceptedQuotes ?? 0} orders finalised`}
            icon={TrendingUp}
            onClick={() => navigate("/quotations")}
            accentColor="emerald"
          />
        </div>

        {/* ── Main Grid ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">

          {/* Left — 2/3 */}
          <div className="lg:col-span-2 flex flex-col gap-5">


            {/* Pipeline Funnel */}
            <section className="bg-white border border-slate-200 rounded-lg">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div>
                  <h2 className="text-sm font-semibold text-slate-800">Lead Pipeline</h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Stage-wise conversion breakdown
                  </p>
                </div>
                <button
                  onClick={() => navigate("/leads")}
                  className="text-[11px] text-indigo-600 hover:text-indigo-700 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  Manage <ChevronRight size={12} strokeWidth={2.5} />
                </button>
              </div>

              <div className="p-5">
                {funnel.length === 0 ? (
                  <EmptyState icon={Target} message="No pipeline data available" />
                ) : (
                  <div className="space-y-3">
                    {funnel.map(({ label, count, pct }) => (
                      <div key={label} className="grid grid-cols-[100px_1fr_60px_48px] items-center gap-3">
                        {/* Stage name */}
                        <span className="text-[12px] font-medium text-slate-600 truncate">
                          {label}
                        </span>
                        {/* Bar */}
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${(count / maxFunnelCount) * 100}%`,
                              backgroundColor: PIPELINE_COLORS[label] || "#6366f1",
                            }}
                          />
                        </div>
                        {/* Count */}
                        <span className="text-[12px] font-semibold text-slate-800 tabular-nums text-right">
                          {count.toLocaleString()}
                        </span>
                        {/* Drop-off */}
                        <span className="text-[11px] text-slate-400 font-medium tabular-nums text-right">
                          {pct}%
                        </span>
                      </div>
                    ))}
                    <div className="grid grid-cols-[100px_1fr_60px_48px] items-center gap-3 pt-1 border-t border-slate-100">
                      <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                        Stage
                      </span>
                      <span />
                      <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider text-right">
                        Count
                      </span>
                      <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider text-right">
                        Drop%
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Recent Quotations Table */}
            <section className="bg-white border border-slate-200 rounded-lg">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div>
                  <h2 className="text-sm font-semibold text-slate-800">Recent Quotations</h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">Latest quote activity</p>
                </div>
                <button
                  onClick={() => navigate("/quotations")}
                  className="text-[11px] text-indigo-600 hover:text-indigo-700 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  View all <ChevronRight size={12} strokeWidth={2.5} />
                </button>
              </div>

              {quotes.length === 0 ? (
                <div className="p-5">
                  <EmptyState icon={FileText} message="No quotations on record" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-100">
                        {["Quote #", "Lead", "Status", "Amount"].map((h) => (
                          <th
                            key={h}
                            className="px-5 py-3 text-left text-[10px] font-semibold text-slate-400 uppercase tracking-wider last:text-right"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {quotes.slice(0, 5).map((q) => (
                        <tr
                          key={q.id}
                          className="hover:bg-slate-50/60 transition-colors cursor-pointer"
                          onClick={() => navigate("/quotations")}
                        >
                          <td className="px-5 py-3 text-[12px] font-medium text-slate-800 tabular-nums whitespace-nowrap">
                            {q.quoteNumber}
                          </td>
                          <td className="px-5 py-3 text-[12px] text-slate-600 truncate max-w-[180px]">
                            {q.lead || "—"}
                          </td>
                          <td className="px-5 py-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${
                                STATUS_STYLES[q.status] || "bg-slate-50 text-slate-600"
                              }`}
                            >
                              {q.status}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-[12px] font-semibold text-slate-800 tabular-nums text-right whitespace-nowrap">
                            {fmt(q.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* Right — 1/3 */}
          <div className="flex flex-col gap-5">

            {/* Upcoming Tasks */}
            <section className="bg-white border border-slate-200 rounded-lg">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Calendar size={14} className="text-slate-400" />
                  <h2 className="text-sm font-semibold text-slate-800">Upcoming Tasks</h2>
                </div>
                {tasks.length > 0 && (
                  <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                    {tasks.length}
                  </span>
                )}
              </div>

              <div
                className="max-h-72 overflow-y-auto divide-y divide-slate-50"
                style={{ scrollbarWidth: "thin", scrollbarColor: "#e2e8f0 transparent" }}
              >
                {tasks.length === 0 ? (
                  <div className="p-5">
                    <EmptyState icon={CheckCircle2} message="No upcoming tasks" />
                  </div>
                ) : (
                  tasks.map((t) => {
                    const overdue = new Date(t.nextFollowUpDate) < new Date();
                    return (
                      <div
                        key={t.id}
                        onClick={() => navigate("/leads")}
                        className="px-5 py-3.5 hover:bg-slate-50/60 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-3 mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            {overdue && (
                              <AlertTriangle
                                size={11}
                                className="text-rose-500 shrink-0"
                                strokeWidth={2.5}
                              />
                            )}
                            <span
                              className={`text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded ${
                                overdue
                                  ? "bg-rose-50 text-rose-600"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {t.activityType}
                            </span>
                          </div>
                          <span
                            className={`text-[10px] font-medium shrink-0 tabular-nums ${
                              overdue ? "text-rose-500" : "text-slate-400"
                            }`}
                          >
                            {fmtDate(t.nextFollowUpDate)}
                          </span>
                        </div>
                        <p className="text-[12px] font-medium text-slate-800 truncate">
                          {t.leadName}
                        </p>
                        {t.notes && (
                          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1 leading-relaxed">
                            {t.notes}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Campaign Budget */}
            <section className="bg-white border border-slate-200 rounded-lg">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <BarChart3 size={14} className="text-slate-400" />
                  <h2 className="text-sm font-semibold text-slate-800">Campaign Budget</h2>
                </div>
                <button
                  onClick={() => navigate("/campaigns")}
                  className="text-[11px] text-indigo-600 hover:text-indigo-700 font-semibold cursor-pointer"
                >
                  Configure
                </button>
              </div>

              <div className="px-5 py-4 space-y-4">
                <BudgetRow
                  label="Total Budget"
                  value={fmt(campaigns.budget || 0)}
                  pct={100}
                  color="#6366f1"
                />
                <BudgetRow
                  label="Spent"
                  value={fmt(campaigns.spent || 0)}
                  pct={campaigns.budget ? (campaigns.spent / campaigns.budget) * 100 : 0}
                  color="#f59e0b"
                />
                <BudgetRow
                  label="Expected Revenue"
                  value={fmt(campaigns.revenue || 0)}
                  pct={campaigns.budget ? (campaigns.revenue / campaigns.budget) * 100 : 0}
                  color="#10b981"
                />
                {campaigns.budget > 0 && (
                  <div className="pt-3 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-[11px] text-slate-400 font-medium">ROI</span>
                    <span className="text-[12px] font-semibold text-slate-800 tabular-nums">
                      {campaigns.spent > 0
                        ? `${(((campaigns.revenue - campaigns.spent) / campaigns.spent) * 100).toFixed(1)}%`
                        : "—"}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Recent Activity Feed */}
            <section className="bg-white border border-slate-200 rounded-lg">
              <div className="px-5 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Activity size={14} className="text-slate-400" />
                  <h2 className="text-sm font-semibold text-slate-800">Recent Activity</h2>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 ml-5">
                  Latest pipeline events
                </p>
              </div>

              <div
                className="max-h-72 overflow-y-auto divide-y divide-slate-50"
                style={{ scrollbarWidth: "thin", scrollbarColor: "#e2e8f0 transparent" }}
              >
                {quotes.length === 0 && leads.length === 0 ? (
                  <div className="p-5">
                    <EmptyState icon={Activity} message="No recent activity" />
                  </div>
                ) : (
                  <>
                    {quotes.slice(0, 3).map((q) => (
                      <ActivityRow
                        key={`q-${q.id}`}
                        dot="#6366f1"
                        primary={`Quotation ${q.quoteNumber}`}
                        secondary={q.lead || "Unassigned lead"}
                        meta={fmt(q.total)}
                        badge={q.status}
                        badgeStyle={STATUS_STYLES[q.status]}
                        onClick={() => navigate("/quotations")}
                      />
                    ))}
                    {leads.slice(0, 3).map((l) => (
                      <ActivityRow
                        key={`l-${l.id}`}
                        dot="#10b981"
                        primary={l.name}
                        secondary={l.company || "Individual client"}
                        meta={fmtDate(l.createdAt)}
                        badge={l.leadStatus}
                        badgeStyle="bg-slate-100 text-slate-600"
                        onClick={() => navigate("/leads")}
                      />
                    ))}
                  </>
                )}
              </div>
            </section>

          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Sub-components
───────────────────────────────────────────── */

/** KPI metric card */
function KpiCard({ label, value, sub, icon: Icon, onClick, accentColor }) {
  return (
    <div
      onClick={onClick}
      className="relative bg-white border border-slate-200 rounded-lg p-5 cursor-pointer transition-all hover:border-slate-300 hover:shadow-sm select-none"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
            {label}
          </p>
          <p className="text-2xl font-semibold text-slate-900 tabular-nums tracking-tight">
            {value ?? "—"}
          </p>
          <p className="text-[11px] text-slate-400 font-medium leading-snug">{sub}</p>
        </div>
        <div className="mt-0.5 shrink-0">
          <Icon size={16} className="text-slate-300" />
        </div>
      </div>
    </div>
  );
}


/** Budget progress row */
function BudgetRow({ label, value, pct, color }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-500">{label}</span>
        <span className="text-[12px] font-semibold text-slate-800 tabular-nums">{value}</span>
      </div>
      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

/** Activity feed row */
function ActivityRow({ dot, primary, secondary, meta, badge, badgeStyle, onClick }) {
  return (
    <div
      onClick={onClick}
      className="px-5 py-3.5 flex items-start gap-3 hover:bg-slate-50/60 transition-colors cursor-pointer"
    >
      {/* Dot */}
      <div className="mt-1.5 shrink-0">
        <span
          className="block w-1.5 h-1.5 rounded-full"
          style={{ backgroundColor: dot }}
        />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          <span className="text-[12px] font-medium text-slate-800 truncate">
            {primary}
          </span>
          {badge && (
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${badgeStyle}`}>
              {badge}
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-400 truncate">{secondary}</p>
      </div>

      {/* Meta */}
      <span className="text-[11px] text-slate-400 font-medium shrink-0 tabular-nums self-center">
        {meta}
      </span>
    </div>
  );
}

/** Generic empty state */
function EmptyState({ icon: Icon, message }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 gap-2 text-slate-300">
      <Icon size={20} strokeWidth={1.5} />
      <p className="text-[11px] font-medium text-slate-400">{message}</p>
    </div>
  );
}
