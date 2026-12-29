import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/shared/api/httpClient.js";
import { formatCurrency, formatShortDate } from "@/shared/lib/formatters.js";
import { PageHeader } from "@/shared/ui/layout/PageShell.jsx";
import HeroMetrics from "@/shared/ui/cards/HeroMetrics.jsx";
import DashboardInsights from "@/features/crm/dashboard/components/DashboardInsights.jsx";
import Skeleton from "@/shared/ui/feedback/Skeleton.jsx";
import ErrorState from "@/shared/ui/feedback/ErrorState.jsx";
import EmptyState from "@/shared/ui/feedback/EmptyState.jsx";
import {
  FileText, Plus, RefreshCw, ChevronRight,
  CheckCircle2, AlertTriangle, Calendar, Activity,
  BarChart3, Target, SlidersHorizontal, Users, Megaphone, Receipt, TrendingUp, LayoutDashboard,
} from "lucide-react";
import { parseError } from "@/shared/lib/errors.js";

const API = "/api";

/* ─────────────────────────────────────────────
   Helpers
───────────────────────────────────────────── */
const fmt = (n) =>
  formatCurrency(n, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmtDate = (d) => formatShortDate(d);

const STATUS_STYLES = {
  Draft:    "bg-sunken text-ink-secondary",
  Sent:     "bg-info-soft text-info",
  Viewed:   "bg-info-soft text-info",
  Accepted: "bg-success-soft text-success",
  Rejected: "bg-danger-soft text-danger",
  Expired:  "bg-warning-soft text-warning",
};

const PIPELINE_COLORS = {
  New:         "var(--color-stage-new)",
  Contacted:   "var(--color-stage-contacted)",
  Qualified:   "var(--color-stage-qualified)",
  Negotiation: "var(--color-stage-negotiation)",
  Won:         "var(--color-stage-won)",
  Lost:        "var(--color-stage-lost)",
};

const DASHBOARD_WIDGETS = [
  ["pipeline", "Lead pipeline"],
  ["quotes", "Recent quotations"],
  ["tasks", "Upcoming tasks"],
  ["campaigns", "Campaign budget"],
  ["activity", "Recent activity"],
];

/* ─────────────────────────────────────────────
   Loading Skeleton
───────────────────────────────────────────── */
function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard" aria-busy="true" className="workspace-canvas h-full overflow-y-auto">
      <div className="ui-page-width ui-page-spacing flex flex-col">
        <div className="ui-panel ui-panel-padding flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-52" />
          </div>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-10 w-24" />)}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-[1.2fr_repeat(3,minmax(0,1fr))]">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="ui-panel ui-panel-padding space-y-3">
              <div className="flex items-center gap-3"><Skeleton className="size-10" /><Skeleton className="h-4 w-28" /></div>
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {[1, 2].map((item) => (
            <div key={item} className={`ui-panel ui-panel-padding space-y-4 ${item === 1 ? 'lg:col-span-2' : ''}`}>
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-40 w-full" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {[1, 2].map((item) => <div key={item} className="ui-panel ui-panel-padding space-y-4">
              <Skeleton className="h-5 w-36" /><Skeleton className="h-40 w-full" />
            </div>)}
          </div>
          <div className="space-y-4">
            {[1, 2, 3].map((item) => <div key={item} className="ui-panel ui-panel-padding space-y-4">
              <Skeleton className="h-5 w-32" /><Skeleton className="h-24 w-full" />
            </div>)}
          </div>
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
  const [loadError, setLoadError] = useState(false);
  const [loadErrorDetails, setLoadErrorDetails] = useState(null);
  const [showWidgetSettings, setShowWidgetSettings] = useState(false);
  const [visibleWidgets, setVisibleWidgets] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("crm:dashboard-widgets") || "null");
      return saved || Object.fromEntries(DASHBOARD_WIDGETS.map(([key]) => [key, true]));
    } catch {
      return Object.fromEntries(DASHBOARD_WIDGETS.map(([key]) => [key, true]));
    }
  });
  const navigate = useNavigate();

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setLoadError(false);
    setLoadErrorDetails(null);
    try {
      const res = await api.get(`${API}/dashboard/summary`);
      setData(res.data);
      setLastUpdated(new Date());
    } catch (err) {
      const parsed = parseError(err, "Dashboard data could not be loaded.");
      setLoadErrorDetails({
        message: parsed.message,
        status: parsed.status,
        requestId: parsed.requestId,
        url: err?.config?.baseURL ? `${err.config.baseURL}${err.config.url || ""}` : "http://localhost:8000/api/dashboard/summary",
        networkFailure: !err?.response,
      });
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const toggleWidget = (key) => {
    setVisibleWidgets((current) => {
      const next = { ...current, [key]: !current[key] };
      localStorage.setItem("crm:dashboard-widgets", JSON.stringify(next));
      return next;
    });
  };

  if (loading) return <DashboardSkeleton />;

  const stats       = data?.stats        || {};
  const funnel      = data?.funnel       || [];
  const campaigns   = data?.campaigns    || {};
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

  const heroItems = [
    {
      label: "Total Sales Leads",
      icon: <Users />,
      value: stats.totalLeads ?? "—",
      sub: data ? `${stats.newLeads ?? 0} new, awaiting contact` : "Data unavailable",
      onClick: () => navigate("/leads"),
    },
    {
      label: "Active Campaigns",
      icon: <Megaphone />,
      value: stats.activeCampaigns ?? "—",
      sub: data ? `${stats.totalCampaigns ?? 0} total campaigns` : "Data unavailable",
      onClick: () => navigate("/campaigns"),
    },
    {
      label: "Pending Quotations",
      icon: <Receipt />,
      value: stats.pendingQuotes ?? "—",
      sub: data ? `${(stats.conversionRate ?? 0).toFixed(0)}% historic conversion` : "Data unavailable",
      onClick: () => navigate("/quotations"),
    },
    {
      label: "Revenue Closed",
      icon: <TrendingUp />,
      value: data ? fmt(stats.acceptedValue) : "—",
      sub: data ? `${stats.acceptedQuotes ?? 0} accepted quotations` : "Data unavailable",
      onClick: () => navigate("/quotations"),
    },
  ];

  return (
    <div
      className="workspace-canvas h-full flex flex-col overflow-y-auto"
      style={{ scrollbarWidth: "thin", scrollbarColor: "var(--color-line) transparent" }}
    >
      <div className="ui-page-width ui-page-spacing flex flex-col">

        {/* ── Header ── */}
        <PageHeader
          variant="panel"
          title="Dashboard"
          eyebrow={<div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-highlight-soft px-2.5 py-1 text-micro font-semibold text-highlight"><LayoutDashboard size={13} /> Operations overview</div>}
          subtitle={<>{dateStr} · Workspace activity</>}
          actions={<div className="flex items-center gap-2 flex-wrap">
            {lastUpdatedStr && (
              <span className="text-label text-ink-muted font-medium hidden sm:block mr-1">
                Updated {lastUpdatedStr}
              </span>
            )}
            <button
              type="button"
              onClick={() => fetchData(true)}
              disabled={refreshing}
              className="inline-flex h-10 pointer-coarse:h-11 items-center justify-center gap-2 rounded-control border border-line bg-surface px-4 text-body font-medium text-ink-secondary hover:bg-sunken active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowWidgetSettings((current) => !current)}
              aria-expanded={showWidgetSettings}
              className="inline-flex h-10 pointer-coarse:h-11 items-center justify-center gap-2 rounded-control border border-line bg-surface px-4 text-body font-medium text-ink-secondary hover:bg-sunken cursor-pointer"
            >
              <SlidersHorizontal size={14} /> Widgets
            </button>
            <button
              type="button"
              onClick={() => navigate("/leads")}
              className="inline-flex h-10 pointer-coarse:h-11 items-center justify-center gap-2 rounded-control border border-line bg-surface px-4 text-body font-medium text-ink-secondary hover:bg-sunken active:scale-[0.98] cursor-pointer"
            >
              <Plus size={14} strokeWidth={2.25} /> Add Lead
            </button>
            <button
              type="button"
              onClick={() => navigate("/quotations")}
              className="inline-flex h-10 pointer-coarse:h-11 items-center justify-center gap-2 rounded-control bg-brand shadow-primary px-4 text-body font-semibold text-on-brand hover:bg-brand-hover active:translate-y-px cursor-pointer"
            >
              <Plus size={14} strokeWidth={2.25} /> New Quotation
            </button>
          </div>}
        />

        {showWidgetSettings && (
          <div className="grid gap-2 rounded-card border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5" aria-label="Dashboard widget visibility">
            {DASHBOARD_WIDGETS.map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 rounded-control px-2 py-2 text-body text-ink-secondary hover:bg-sunken">
                <input type="checkbox" checked={visibleWidgets[key] !== false} onChange={() => toggleWidget(key)} />
                {label}
              </label>
            ))}
          </div>
        )}

        {loadError && (
          <ErrorState
            tone="warning"
            title={data ? "Dashboard refresh failed" : "Dashboard data could not be loaded"}
            message={loadErrorDetails?.message || "Check the backend connection and try again."}
            onRetry={() => fetchData(true)}
            retryLabel="Retry"
            retrying={refreshing}
          >
            {loadErrorDetails?.url && <p className="mt-1 break-all font-mono text-micro">{loadErrorDetails.status ? `HTTP ${loadErrorDetails.status} · ` : ""}{loadErrorDetails.url}</p>}
            {loadErrorDetails?.networkFailure && <p className="mt-2 text-label">Start the backend service, then retry this dashboard request.</p>}
            {loadErrorDetails?.requestId && <p className="mt-1 text-micro">Reference {loadErrorDetails.requestId}</p>}
          </ErrorState>
        )}
        {/* Workspace metrics */}
        <HeroMetrics items={[heroItems[3], ...heroItems.slice(0, 3)]} hierarchy />
        <DashboardInsights
          dailyStats={data?.dailyStats || []}
          funnel={funnel}
          formatValue={fmt}
          stageColors={PIPELINE_COLORS}
          showPipeline={visibleWidgets.pipeline !== false}
          unavailable={!data && loadError}
          hasDailyStats={Array.isArray(data?.dailyStats)}
          hasFunnel={Array.isArray(data?.funnel)}
        />

        {/* ── Main Grid ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">

          {/* Left — 2/3 */}
          <div className="lg:col-span-2 flex flex-col gap-4 min-w-0">

            {/* Pipeline Funnel */}
            <section className={`${visibleWidgets.pipeline === false ? "hidden" : ""} rounded-card border border-line bg-surface shadow-raised overflow-hidden`}>
              <div className="flex items-center justify-between ui-panel-heading border-b border-line">
                <div>
                  <h2 className="text-section font-semibold text-ink">Lead Pipeline</h2>
                  <p className="text-label text-ink-muted mt-0.5">
                    Stage-wise conversion breakdown
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/leads")}
                  className="text-label text-ink hover:text-accent-strong font-medium flex items-center gap-1 cursor-pointer"
                >
                  Manage <ChevronRight size={13} strokeWidth={2.25} />
                </button>
              </div>

              <div className="ui-panel-padding">
                {funnel.length === 0 ? (
                  <EmptyState icon={Target} kind={!data && loadError ? "unavailable" : "empty"} title={!data && loadError ? "Pipeline data unavailable" : "No pipeline data available"} />
                ) : (
                  <div className="space-y-3">
                    {funnel.map(({ label, count, pct }) => (
                      <div key={label} className="grid grid-cols-[90px_1fr_52px_42px] sm:grid-cols-[100px_1fr_60px_48px] items-center gap-3">
                        <span className="text-body font-medium text-ink-secondary truncate">
                          {label}
                        </span>
                        <div className="h-2 bg-sunken rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-[width] duration-[var(--duration-normal)]"
                            style={{
                              width: `${(count / maxFunnelCount) * 100}%`,
                              backgroundColor: PIPELINE_COLORS[label] || "var(--color-stage-new)",
                            }}
                          />
                        </div>
                        <span className="text-body font-semibold text-ink tabular-nums text-right">
                          {count.toLocaleString()}
                        </span>
                        <span className="text-label text-ink-muted font-medium tabular-nums text-right">
                          {pct}%
                        </span>
                      </div>
                    ))}
                    <div className="grid grid-cols-[90px_1fr_52px_42px] sm:grid-cols-[100px_1fr_60px_48px] items-center gap-3 pt-2 border-t border-line">
                      <span className="text-micro font-medium text-ink-muted uppercase tracking-wider">
                        Stage
                      </span>
                      <span />
                      <span className="text-micro font-medium text-ink-muted uppercase tracking-wider text-right">
                        Count
                      </span>
                      <span className="text-micro font-medium text-ink-muted uppercase tracking-wider text-right">
                        Drop%
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Recent Quotations Table */}
            <section className={`${visibleWidgets.quotes === false ? "hidden" : ""} rounded-card border border-line bg-surface shadow-raised overflow-hidden`}>
              <div className="flex items-center justify-between ui-panel-heading border-b border-line">
                <div>
                  <h2 className="text-section font-semibold text-ink">Recent Quotations</h2>
                  <p className="text-label text-ink-muted mt-0.5">Latest quote activity</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/quotations")}
                  className="text-label text-ink hover:text-accent-strong font-medium flex items-center gap-1 cursor-pointer"
                >
                  View all <ChevronRight size={13} strokeWidth={2.25} />
                </button>
              </div>

              {quotes.length === 0 ? (
                <div className="ui-panel-padding">
                  <EmptyState icon={FileText} kind={!data && loadError ? "unavailable" : "empty"} title={!data && loadError ? "Quotation data unavailable" : "No quotations on record"} />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-body">
                    <thead className="bg-sunken">
                      <tr className="border-b border-line">
                        {["Quote #", "Lead", "Status", "Amount"].map((h) => (
                          <th
                            key={h}
                            className="h-9 px-4 text-left text-label font-medium text-ink-muted last:text-right"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="rows-stagger divide-y divide-line">
                      {quotes.slice(0, 5).map((q) => (
                        <tr
                          key={q.id}
                          tabIndex={0}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              navigate("/quotations");
                            }
                          }}
                          className="hover:bg-accent-soft/60 transition-colors cursor-pointer"
                          onClick={() => navigate("/quotations")}
                        >
                          <td className="h-10 px-4 text-body font-medium text-ink tabular-nums whitespace-nowrap">
                            {q.quoteNumber}
                          </td>
                          <td className="h-10 px-4 text-body text-ink-secondary truncate max-w-[180px]">
                            {q.lead || "—"}
                          </td>
                          <td className="h-10 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-chip px-2 py-0.5 text-label font-medium ${
                                STATUS_STYLES[q.status] || "bg-sunken text-ink-secondary"
                              }`}
                            >
                              <span className="size-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />
                              {q.status}
                            </span>
                          </td>
                          <td className="h-10 px-4 text-body font-semibold text-ink tabular-nums text-right whitespace-nowrap">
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
          <div className="flex flex-col gap-4 min-w-0">

            {/* Upcoming Tasks */}
            <section className={`${visibleWidgets.tasks === false ? "hidden" : ""} rounded-card border border-line bg-surface shadow-raised overflow-hidden`}>
              <div className="flex items-center justify-between ui-panel-heading border-b border-line">
                <div className="flex items-center gap-2">
                  <Calendar size={16} className="text-ink-muted" />
                  <h2 className="text-section font-semibold text-ink">Upcoming Tasks</h2>
                </div>
                {tasks.length > 0 && (
                  <span className="text-label font-medium text-ink-secondary bg-sunken px-2 py-0.5 rounded-full tabular-nums">
                    {tasks.length}
                  </span>
                )}
              </div>

              <div
                className="max-h-72 overflow-y-auto divide-y divide-line"
                style={{ scrollbarWidth: "thin", scrollbarColor: "var(--color-line) transparent" }}
              >
                {tasks.length === 0 ? (
                  <div className="ui-panel-padding">
                    <EmptyState icon={CheckCircle2} kind={!data && loadError ? "unavailable" : "empty"} title={!data && loadError ? "Task data unavailable" : "No upcoming tasks"} />
                  </div>
                ) : (
                  tasks.map((t) => {
                    const overdue = new Date(t.nextFollowUpDate) < new Date();
                    return (
                      <div
                        key={t.id}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            navigate("/leads");
                          }
                        }}
                        onClick={() => navigate("/leads")}
                        className="px-5 py-3 hover:bg-accent-soft/60 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-3 mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            {overdue && (
                              <AlertTriangle
                                size={12}
                                className="text-danger shrink-0"
                                strokeWidth={2.25}
                              />
                            )}
                            <span
                              className={`text-micro font-medium px-2 py-0.5 rounded-chip ${
                                overdue
                                  ? "bg-danger-soft text-danger"
                                  : "bg-sunken text-ink-secondary"
                              }`}
                            >
                              {t.activityType}
                            </span>
                          </div>
                          <span
                            className={`text-label font-medium shrink-0 tabular-nums ${
                              overdue ? "text-danger" : "text-ink-muted"
                            }`}
                          >
                            {fmtDate(t.nextFollowUpDate)}
                          </span>
                        </div>
                        <p className="text-body font-medium text-ink truncate">
                          {t.leadName}
                        </p>
                        {t.notes && (
                          <p className="text-label text-ink-muted mt-0.5 line-clamp-1 leading-relaxed">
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
            <section className={`${visibleWidgets.campaigns === false ? "hidden" : ""} rounded-card border border-line bg-surface shadow-raised overflow-hidden`}>
              <div className="flex items-center justify-between ui-panel-heading border-b border-line">
                <div className="flex items-center gap-2">
                  <BarChart3 size={16} className="text-ink-muted" />
                  <h2 className="text-section font-semibold text-ink">Campaign Budget</h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/campaigns")}
                  className="text-label text-ink hover:text-accent-strong font-medium cursor-pointer"
                >
                  Configure
                </button>
              </div>

              {!data && loadError ? <EmptyState kind="unavailable" title="Budget data unavailable" /> : <div className="px-5 py-4 space-y-4">
                <BudgetRow
                  label="Total Budget"
                  value={fmt(campaigns.budget || 0)}
                  pct={100}
                  color="var(--color-stage-qualified)"
                />
                <BudgetRow
                  label="Spent"
                  value={fmt(campaigns.spent || 0)}
                  pct={campaigns.budget ? (campaigns.spent / campaigns.budget) * 100 : 0}
                  color="var(--color-stage-negotiation)"
                />
                <BudgetRow
                  label="Expected Revenue"
                  value={fmt(campaigns.revenue || 0)}
                  pct={campaigns.budget ? (campaigns.revenue / campaigns.budget) * 100 : 0}
                  color="var(--color-stage-won)"
                />
                {campaigns.budget > 0 && (
                  <div className="pt-3 border-t border-line flex justify-between items-center">
                    <span className="text-label text-ink-muted font-medium">ROI</span>
                    <span className="text-body font-semibold text-ink tabular-nums">
                      {campaigns.spent > 0
                        ? `${(((campaigns.revenue - campaigns.spent) / campaigns.spent) * 100).toFixed(1)}%`
                        : "—"}
                    </span>
                  </div>
                )}
              </div>}
            </section>

            {/* Recent Activity Feed */}
            <section className={`${visibleWidgets.activity === false ? "hidden" : ""} rounded-card border border-line bg-surface shadow-raised overflow-hidden`}>
              <div className="ui-panel-heading border-b border-line">
                <div className="flex items-center gap-2">
                  <Activity size={16} className="text-ink-muted" />
                  <h2 className="text-section font-semibold text-ink">Recent Activity</h2>
                </div>
                <p className="text-label text-ink-muted mt-0.5 ml-6">
                  Latest pipeline events
                </p>
              </div>

              <div
                className="max-h-72 overflow-y-auto divide-y divide-line"
                style={{ scrollbarWidth: "thin", scrollbarColor: "var(--color-line) transparent" }}
              >
                {quotes.length === 0 && leads.length === 0 ? (
                  <div className="ui-panel-padding">
                    <EmptyState icon={Activity} kind={!data && loadError ? "unavailable" : "empty"} title={!data && loadError ? "Activity data unavailable" : "No recent activity"} />
                  </div>
                ) : (
                  <>
                    {quotes.slice(0, 3).map((q) => (
                      <ActivityRow
                        key={`q-${q.id}`}
                        dot="var(--color-stage-qualified)"
                        primary={`Quotation ${q.quoteNumber}`}
                        secondary={q.lead || "Unassigned lead"}
                        meta={fmt(q.total)}
                        badge={q.status}
                        badgeStyle={STATUS_STYLES[q.status] || "bg-sunken text-ink-secondary"}
                        onClick={() => navigate("/quotations")}
                      />
                    ))}
                    {leads.slice(0, 3).map((l) => (
                      <ActivityRow
                        key={`l-${l.id}`}
                        dot="var(--color-stage-won)"
                        primary={l.name}
                        secondary={l.company || "Individual client"}
                        meta={fmtDate(l.createdAt)}
                        badge={l.leadStatus}
                        badgeStyle="bg-sunken text-ink-secondary"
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

/** Budget progress row */
function BudgetRow({ label, value, pct, color }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-label font-medium text-ink-muted">{label}</span>
        <span className="text-body font-semibold text-ink tabular-nums">{value}</span>
      </div>
      <div className="h-1.5 bg-sunken rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-[width] duration-[var(--duration-normal)]"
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
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick?.();
        }
      }}
      className="px-5 py-3 flex items-start gap-3 hover:bg-accent-soft/60 transition-colors cursor-pointer"
    >
      <div className="mt-2 shrink-0">
        <span
          className="block size-1.5 rounded-full"
          style={{ backgroundColor: dot }}
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          <span className="text-body font-medium text-ink truncate">
            {primary}
          </span>
          {badge && (
            <span className={`inline-flex items-center rounded-chip px-2 py-0.5 text-micro font-medium shrink-0 ${badgeStyle}`}>
              {badge}
            </span>
          )}
        </div>
        <p className="text-label text-ink-muted truncate">{secondary}</p>
      </div>

      <span className="text-label text-ink-muted font-medium shrink-0 tabular-nums self-center">
        {meta}
      </span>
    </div>
  );
}
