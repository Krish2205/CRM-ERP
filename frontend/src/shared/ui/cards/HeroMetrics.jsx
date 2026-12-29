import AnimatedNumber from '@/shared/motion/AnimatedNumber.jsx';
import { cloneElement, isValidElement } from 'react';
import { Card } from '@/shared/ui/primitives/Controls.jsx';

export default function HeroMetrics({ items = [], className = '' }) {
  if (!items.length) return null;
  const tones = ['bg-highlight-soft text-highlight', 'bg-info-soft text-info', 'bg-accent-soft text-accent-strong', 'bg-success-soft text-success'];

  return (
    <section aria-label="Workspace metrics" className={`grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4 ${className}`}>
      {items.map((item, index) => {
        const Tag = typeof item.onClick === 'function' ? 'button' : 'div';
        return (
          <Card as={Tag} key={item.label || index} type={Tag === 'button' ? 'button' : undefined} onClick={item.onClick}
            className="group relative min-w-0 overflow-hidden text-left transition-colors hover:border-highlight/40">
            <div className="flex items-center gap-3">
              <span className={`grid size-10 shrink-0 place-items-center rounded-control ${tones[index % tones.length]}`}>
                {isValidElement(item.icon) && cloneElement(item.icon, { size: 21, 'aria-hidden': true })}
              </span>
              <p className="text-label font-semibold text-ink-secondary">{item.label}</p>
            </div>
            <p className="mt-3 truncate text-kpi font-extrabold tabular-nums text-ink" title={String(item.value ?? '')}>
              {Number.isInteger(item.value) ? <AnimatedNumber value={item.value} /> : (item.value ?? '–')}
            </p>
            {item.sub && <p className="mt-1 text-label text-ink-muted">{item.sub}</p>}
          </Card>
        );
      })}
    </section>
  );
}
