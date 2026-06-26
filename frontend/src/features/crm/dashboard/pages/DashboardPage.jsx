import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/shared/api/httpClient.js";
import { formatCurrency, formatShortDate } from "@/shared/lib/formatters.js";
import {
  Users, Megaphone, FileText, Receipt,
  TrendingUp, TrendingDown, Plus,
  ArrowRight, CheckCircle2, Clock,
  AlertCircle, XCircle, Zap, Calendar,
} from "lucide-react";

const API = "/api";

export default function DashboardPage() {
  const [leads,      setLeads]      = useState([]);
  const [campaigns,  setCampaigns]  = useState([]);
  const [quotes,     setQuotes]     = useState([]);
  const [tasks,      setTasks]      = useState([]);
  const [loading,    setLoading]    = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      api.get(`${API}/leads`),
      api.get(`${API}/campaigns`),
      api.get(`${API}/quotations`),
      api.get(`${API}/tasks/upcoming`),
    ]).then(([l, c, q, t]) => {
      setLeads(l.data);
      setCampaigns(c.data);
      setQuotes(q.data);
      setTasks(t.data);
    }).catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  /* ── Derived stats ── */
  const stats = useMemo(() => {
    const totalLeads      = leads.length;
    const newLeads        = leads.filter(l => l.leadStatus === "New").length;
    const qualifiedLeads  = leads.filter(l => l.leadStatus === "Qualified").length;
    const activeCampaigns = campaigns.filter(c => c.status === "Active").length;

    const totalQuoteValue    = quotes.reduce((s, q) => s + (q.total || 0), 0);
    const acceptedQuotes     = quotes.filter(q => q.status === "Accepted");
    const acceptedValue      = acceptedQuotes.reduce((s, q) => s + (q.total || 0), 0);
    const pendingQuotes      = quotes.filter(q => ["Draft","Sent","Viewed"].includes(q.status)).length;
    const conversionRate     = quotes.length ? (acceptedQuotes.length / quotes.length) * 100 : 0;

    return {
      totalLeads, newLeads, qualifiedLeads,
      activeCampaigns,
      totalQuoteValue, acceptedValue, pendingQuotes, conversionRate,
      totalQuotes: quotes.length,
      acceptedQuotes: acceptedQuotes.length,
    };
  }, [leads, campaigns, quotes]);

  /* ── Lead funnel stages ── */
  const funnelStages = useMemo(() => {
    const stages = ["New","Contacted","Qualified","Negotiation","Won","Lost"];
    const total  = leads.length || 1;
    return stages.map(stage => ({
      label: stage,
      count: leads.filter(l => l.leadStatus === stage).length,
      pct:   Math.round((leads.filter(l => l.leadStatus === stage).length / total) * 100),
    }));
  }, [leads]);

  /* ── Recent quotes (last 5) ── */
  const recentQuotes = useMemo(() =>
    [...quotes].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5),
  [quotes]);

  /* ── Recent leads (last 5) ── */
  const recentLeads = useMemo(() =>
    [...leads].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5),
  [leads]);

  const fmt = (n) => formatCurrency(n, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const fmtDate = (d) => formatShortDate(d);

  const getStatusColor = (status) => ({
    Draft:    "bg-slate-100 text-slate-600",
    Sent:     "bg-blue-100 text-blue-700",
    Viewed:   "bg-purple-100 text-purple-700",
    Accepted: "bg-emerald-100 text-emerald-700",
    Rejected: "bg-red-100 text-red-600",
    Expired:  "bg-orange-100 text-orange-700",
  }[status] || "bg-gray-100 text-gray-600");

  const getStatusIcon = (status) => ({
    Accepted: <CheckCircle2 size={12} />,
    Sent:     <Clock size={12} />,
    Rejected: <XCircle size={12} />,
    Draft:    <AlertCircle size={12} />,
  }[status] || null);

  const funnelColor = (label) => ({
    New:         "bg-blue-500",
    Contacted:   "bg-indigo-500",
    Qualified:   "bg-violet-500",
    Negotiation: "bg-amber-500",
    Won:         "bg-emerald-500",
    Lost:        "bg-red-400",
  }[label] || "bg-slate-400");

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 text-sm">Loading dashboard…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* ── Page Header ── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
            <p className="text-slate-500 text-sm mt-1">
              {new Date().toLocaleDateString("en-IN", { weekday:"long", day:"numeric", month:"long", year:"numeric" })}
            </p>
          </div>
          {/* Quick Actions */}
          <div className="flex gap-2">
            <button
              onClick={() => navigate("/leads")}
              className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-all shadow-sm"
            >
              <Plus size={15} /> Add Lead
            </button>
            <button
              onClick={() => navigate("/quotations")}
              className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold shadow-lg shadow-indigo-200 hover:shadow-md hover:scale-105 transition-all duration-200"
            >
              <Plus size={15} /> New Quote
            </button>
          </div>
        </div>

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard
            label="Total Leads"
            value={stats.totalLeads}
            sub={`${stats.newLeads} new`}
            icon={<Users size={20} className="text-indigo-600" />}
            accent="indigo"
            onClick={() => navigate("/leads")}
          />
          <KpiCard
            label="Active Campaigns"
            value={stats.activeCampaigns}
            sub={`${campaigns.length} total`}
            icon={<Megaphone size={20} className="text-blue-600" />}
            accent="blue"
            onClick={() => navigate("/campaigns")}
          />
          <KpiCard
            label="Open Quotes"
            value={stats.pendingQuotes}
            sub={`${stats.conversionRate.toFixed(0)}% conversion`}
            icon={<FileText size={20} className="text-violet-600" />}
            accent="violet"
            onClick={() => navigate("/quotations")}
          />
          <KpiCard
            label="Revenue Won"
            value={fmt(stats.acceptedValue)}
            sub={`${stats.acceptedQuotes} accepted`}
            icon={<TrendingUp size={20} className="text-emerald-600" />}
            accent="emerald"
            onClick={() => navigate("/quotations")}
          />
        </div>

        {/* ── Middle row: Funnel + Recent Quotes ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Lead Funnel */}
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-slate-900">Lead Pipeline</h2>
              <button onClick={() => navigate("/leads")}
                className="text-xs text-indigo-600 font-semibold flex items-center gap-1 hover:gap-2 transition-all">
                View all <ArrowRight size={12} />
              </button>
            </div>
            <div className="space-y-3">
              {funnelStages.map(({ label, count, pct }) => (
                <div key={label}>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="font-medium text-slate-700">{label}</span>
                    <span className="font-bold text-slate-900">{count}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${funnelColor(label)}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Stage summary */}
            <div className="grid grid-cols-3 gap-3 mt-6 pt-4 border-t border-slate-100">
              {[
                { label: "Qualified", value: stats.qualifiedLeads, color: "text-violet-600" },
                { label: "Won",       value: leads.filter(l => l.leadStatus === "Won").length, color: "text-emerald-600" },
                { label: "Lost",      value: leads.filter(l => l.leadStatus === "Lost").length, color: "text-red-500" },
              ].map(({ label, value, color }) => (
                <div key={label} className="text-center">
                  <p className={`text-xl font-bold ${color}`}>{value}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Quotes */}
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-slate-900">Recent Quotations</h2>
              <button onClick={() => navigate("/quotations")}
                className="text-xs text-indigo-600 font-semibold flex items-center gap-1 hover:gap-2 transition-all">
                View all <ArrowRight size={12} />
              </button>
            </div>

            {recentQuotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-36 text-slate-400 text-sm">
                <FileText size={28} className="mb-2 opacity-30" />
                No quotations yet
              </div>
            ) : (
              <div className="space-y-3">
                {recentQuotes.map(q => (
                  <div key={q.id}
                    onClick={() => navigate("/quotations")}
                    className="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer group">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                      {q.lead?.charAt(0).toUpperCase() || "?"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{q.quoteNumber}</p>
                      <p className="text-xs text-slate-400 truncate">{q.lead || "—"}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold text-slate-900">{fmt(q.total)}</p>
                      <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${getStatusColor(q.status)}`}>
                        {getStatusIcon(q.status)}{q.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Bottom row: Recent Leads + Campaign overview ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Recent Leads */}
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-slate-900">Recent Leads</h2>
              <button onClick={() => navigate("/leads")}
                className="text-xs text-indigo-600 font-semibold flex items-center gap-1 hover:gap-2 transition-all">
                View all <ArrowRight size={12} />
              </button>
            </div>

            {recentLeads.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-36 text-slate-400 text-sm">
                <Users size={28} className="mb-2 opacity-30" />
                No leads yet
              </div>
            ) : (
              <div className="space-y-2">
                {recentLeads.map(lead => (
                  <div key={lead.id}
                    onClick={() => navigate("/leads")}
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer">
                    <div className="w-8 h-8 rounded-full bg-violet-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                      {lead.name?.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{lead.name}</p>
                      <p className="text-xs text-slate-400 truncate">{lead.company || "—"}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className={`inline-flex text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        lead.leadStatus === "Qualified" ? "bg-emerald-100 text-emerald-700" :
                        lead.leadStatus === "New"       ? "bg-blue-100 text-blue-700" :
                        lead.leadStatus === "Won"       ? "bg-emerald-100 text-emerald-700" :
                        lead.leadStatus === "Lost"      ? "bg-red-100 text-red-600" :
                        "bg-amber-100 text-amber-700"
                      }`}>
                        {lead.leadStatus}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">{fmtDate(lead.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Campaigns Overview */}
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-slate-900">Campaigns Overview</h2>
              <button onClick={() => navigate("/campaigns")}
                className="text-xs text-indigo-600 font-semibold flex items-center gap-1 hover:gap-2 transition-all">
                View all <ArrowRight size={12} />
              </button>
            </div>

            {/* Status breakdown */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              {[
                {
                  label: "Active",
                  value: campaigns.filter(c => c.status === "Active").length,
                  cardClass: "bg-emerald-50 border-emerald-100",
                  valueClass: "text-emerald-700",
                },
                {
                  label: "Planned",
                  value: campaigns.filter(c => c.status === "Planned").length,
                  cardClass: "bg-blue-50 border-blue-100",
                  valueClass: "text-blue-700",
                },
                {
                  label: "Paused",
                  value: campaigns.filter(c => c.status === "Paused").length,
                  cardClass: "bg-orange-50 border-orange-100",
                  valueClass: "text-orange-700",
                },
                {
                  label: "Completed",
                  value: campaigns.filter(c => c.status === "Completed").length,
                  cardClass: "bg-indigo-50 border-indigo-100",
                  valueClass: "text-indigo-700",
                },
              ].map(({ label, value, cardClass, valueClass }) => (
                <div key={label} className={`rounded-xl border p-3 ${cardClass}`}>
                  <p className={`text-2xl font-bold ${valueClass}`}>{value}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{label}</p>
                </div>
              ))}
            </div>

            {/* Budget vs revenue */}
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <BudgetRow
                label="Total Budget"
                value={fmt(campaigns.reduce((s, c) => s + (c.budgetedCost || 0), 0))}
                icon={<Zap size={13} />}
                color="text-blue-600"
              />
              <BudgetRow
                label="Total Spent"
                value={fmt(campaigns.reduce((s, c) => s + (c.actualCost || 0), 0))}
                icon={<TrendingDown size={13} />}
                color="text-orange-600"
              />
              <BudgetRow
                label="Expected Revenue"
                value={fmt(campaigns.reduce((s, c) => s + (c.expectedRevenue || 0), 0))}
                icon={<TrendingUp size={13} />}
                color="text-emerald-600"
              />
            </div>
          </div>
        </div>

        </div>

        {/* ── Upcoming Tasks Row ── */}
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <Calendar size={18} className="text-purple-600" />
              <h2 className="font-bold text-slate-900">Upcoming Tasks & Reminders</h2>
            </div>
            <span className="text-xs font-semibold px-2 py-1 bg-purple-50 text-purple-700 rounded-md">
              {tasks.length} Pending
            </span>
          </div>

          {tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-24 text-slate-400 text-sm">
              <CheckCircle2 size={28} className="mb-2 opacity-40 text-emerald-500" />
              You have no upcoming tasks
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tasks.map(t => {
                const isOverdue = new Date(t.nextFollowUpDate) < new Date();
                return (
                  <div key={t.id} onClick={() => navigate("/leads")} className={`p-4 rounded-xl border flex flex-col gap-2 cursor-pointer transition-all hover:-translate-y-0.5 ${
                    isOverdue ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-slate-50 hover:border-purple-200 hover:bg-purple-50/30'
                  }`}>
                    <div className="flex justify-between items-start">
                      <div>
                        <p className={`text-[10px] font-black uppercase tracking-widest ${isOverdue ? 'text-red-500' : 'text-purple-600'}`}>
                          {t.activityType}
                        </p>
                        <p className="text-sm font-bold text-slate-900 truncate mt-0.5" title={t.leadName}>{t.leadName}</p>
                      </div>
                      <div className={`text-[10px] font-bold px-2 py-1 rounded border ${
                        isOverdue ? 'bg-red-100 text-red-700 border-red-200' : 'bg-white text-slate-600 border-slate-200'
                      }`}>
                        {formatShortDate(t.nextFollowUpDate)}
                      </div>
                    </div>
                    {t.notes && <p className="text-xs text-slate-500 line-clamp-2 mt-1">{t.notes}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

/* ── Sub-components ── */
function KpiCard({ label, value, sub, icon, accent, onClick }) {
  const bg = {
    indigo:  "bg-indigo-50",
    blue:    "bg-blue-50",
    violet:  "bg-violet-50",
    emerald: "bg-emerald-50",
  }[accent] || "bg-slate-50";

  return (
    <div
      onClick={onClick}
      className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 hover:shadow-md transition-all cursor-pointer hover:-translate-y-0.5"
    >
      <div className={`inline-flex p-2.5 rounded-lg ${bg} mb-3`}>{icon}</div>
      <p className="text-xl font-bold text-slate-900 mb-0.5">{value}</p>
      <p className="text-xs font-medium text-slate-600">{label}</p>
      <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>
    </div>
  );
}

function BudgetRow({ label, value, icon, color }) {
  return (
    <div className="flex items-center justify-between">
      <div className={`flex items-center gap-2 text-xs font-medium ${color}`}>
        {icon}{label}
      </div>
      <span className="text-sm font-bold text-slate-800">{value}</span>
    </div>
  );
}
