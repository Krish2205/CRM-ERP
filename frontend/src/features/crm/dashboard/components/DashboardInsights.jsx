import { useState } from 'react';
import { BarChart3, Layers3 } from 'lucide-react';
import EmptyState from '@/shared/ui/feedback/EmptyState.jsx';

const COLORS = [1, 2, 3, 4, 5].map((index) => `var(--color-chart-${index})`);

export default function DashboardInsights({
  dailyStats = [], funnel = [], formatValue, stageColors = {}, unavailable = false, hasDailyStats = true, hasFunnel = true, showPipeline = true,
}) {
  const [metric, setMetric] = useState('Leads');
  const values = dailyStats.map((day) => Math.max(0, Number(day[metric]) || 0));
  const max = Math.max(...values, 1);
  const total = funnel.reduce((sum, stage) => sum + (Number(stage.count) || 0), 0);
  let position = 0;
  const segments = funnel.map((stage, index) => {
    const start = position;
    position += total ? ((Number(stage.count) || 0) / total) * 100 : 0;
    return `${stageColors[stage.label] || COLORS[index % COLORS.length]} ${start}% ${position}%`;
  });
  const compact = (value) => new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(value);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <section className={`min-w-0 rounded-card border border-line bg-surface shadow-raised ${showPipeline ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-control bg-highlight-soft text-highlight"><BarChart3 size={19} /></span>
            <div><h2 className="text-section font-semibold text-ink">Activity trend</h2><p className="text-label text-ink-muted">Last 7 days</p></div>
          </div>
          <div className="flex h-9 items-center gap-1 rounded-control border border-line bg-canvas p-1" role="group" aria-label="Trend metric">
            {[['Leads', 'Leads'], ['Revenue', 'Quoted value']].map(([key, label]) => (
              <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)}
                className={`h-full rounded-[calc(var(--radius-control)-3px)] px-3 text-label font-semibold transition-colors focus-visible:outline-offset-1 ${metric === key ? 'bg-nav-active text-on-nav-active' : 'text-ink-muted hover:bg-sunken'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="px-5 py-5">
          {dailyStats.length ? (
            <>
              <div className="flex gap-3">
                <div className="flex h-40 flex-col justify-between text-micro tabular-nums text-ink-muted">
                  {[1, 0.75, 0.5, 0.25, 0].map((fraction) => <span key={fraction}>{compact(max * fraction)}</span>)}
                </div>
                <svg role="img" aria-label={`${metric} over the last seven days`} viewBox="0 0 600 160" preserveAspectRatio="none" className="h-40 min-w-0 flex-1 overflow-visible">
                  {[0, 40, 80, 120, 160].map((y) => <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="var(--color-line)" strokeDasharray="4 4" />)}
                  {values.map((value, index) => {
                    const width = 600 / values.length;
                    const height = (value / max) * 152;
                    return <rect key={index} x={index * width + width * 0.22} y={160 - height} width={width * 0.56} height={height} rx="5" fill={metric === 'Leads' ? 'var(--color-chart-1)' : 'var(--color-chart-3)'}>
                      <title>{dailyStats[index].date}: {metric === 'Revenue' ? formatValue(value) : value}</title>
                    </rect>;
                  })}
                </svg>
              </div>
              <div className="ml-10 mt-2 grid text-center text-micro text-ink-muted" style={{ gridTemplateColumns: `repeat(${dailyStats.length}, minmax(0, 1fr))` }}>
                {dailyStats.map((day, index) => <span key={index} className="truncate">{day.date}</span>)}
              </div>
              <div className="mt-4 flex items-center gap-2 border-t border-line pt-3 text-label text-ink-secondary">
                <span className="size-2.5 rounded-sm" style={{ backgroundColor: metric === 'Leads' ? 'var(--color-chart-1)' : 'var(--color-chart-3)' }} />
                {metric === 'Leads' ? 'Leads' : 'Quoted value'}
              </div>
            </>
          ) : <EmptyState kind={unavailable || !hasDailyStats ? 'unavailable' : 'empty'} title={unavailable || !hasDailyStats ? 'Trend data unavailable' : 'No activity in this period'} className="min-h-44" />}
        </div>
      </section>
      {showPipeline && <section className="min-w-0 rounded-card border border-line bg-surface shadow-raised">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <span className="grid size-9 place-items-center rounded-control bg-highlight-soft text-highlight"><Layers3 size={19} /></span>
          <div><h2 className="text-section font-semibold text-ink">Pipeline mix</h2><p className="text-label text-ink-muted">Leads by stage</p></div>
        </div>
        {funnel.length === 0 ? (
          <EmptyState kind={unavailable || !hasFunnel ? 'unavailable' : 'empty'} title={unavailable || !hasFunnel ? 'Stage data unavailable' : 'No leads by stage yet'} />
        ) : <div className="flex flex-wrap items-center justify-center gap-5 px-5 py-4">
          <div role="img" aria-label={`Pipeline mix, ${total} leads`} className="grid size-32 shrink-0 place-items-center rounded-full" style={{ background: total ? `conic-gradient(${segments.join(', ')})` : 'var(--color-sunken)' }}>
            <div className="grid size-24 place-content-center rounded-full bg-surface text-center">
              <span className="text-kpi font-semibold tabular-nums text-ink">{funnel.length ? total.toLocaleString() : '—'}</span>
              <span className="text-micro text-ink-muted">Leads</span>
            </div>
          </div>
          <ul className="min-w-32 flex-1 space-y-1.5">
            {funnel.map((stage, index) => <li key={stage.label} className="flex items-center gap-2 text-label text-ink-secondary">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: stageColors[stage.label] || COLORS[index % COLORS.length] }} />
              <span className="flex-1 truncate">{stage.label}</span><span className="font-semibold tabular-nums">{stage.count}</span>
            </li>)}
          </ul>
        </div>}
      </section>}
    </div>
  );
}
