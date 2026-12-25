import AnimatedNumber from '@/shared/motion/AnimatedNumber.jsx';

export default function HeroMetrics({ items = [], className = '' }) {
  const [primary, ...rest] = items;

  if (!primary) return null;

  const PrimaryTag = typeof primary.onClick === 'function' ? 'button' : 'div';

  return (
    <section
      className={`on-dark relative overflow-hidden rounded-overlay p-5 md:p-7 text-white bg-[radial-gradient(120%_140%_at_70%_0%,#b84a00_0%,#8f1d12_55%,#5c0b35_100%)] ${className}`}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        <PrimaryTag
          type={typeof primary.onClick === 'function' ? 'button' : undefined}
          onClick={primary.onClick}
          className={`lg:col-span-5 min-w-0 text-left rounded-card ${
            typeof primary.onClick === 'function'
              ? 'cursor-pointer transition-colors hover:bg-white/10 active:scale-[0.99] p-2 -m-2'
              : ''
          }`}
        >
          <p className="text-body font-medium text-white/90">{primary.label}</p>
          <p
            className="mt-2 truncate text-hero font-semibold tabular-nums tracking-tight text-white"
            title={primary.value !== undefined && primary.value !== null ? String(primary.value) : ''}
          >
            {Number.isInteger(primary.value) ? <AnimatedNumber value={primary.value} /> : (primary.value ?? '–')}
          </p>
          {primary.sub && (
            <p className="mt-2 text-label font-medium text-white/80">{primary.sub}</p>
          )}
        </PrimaryTag>

        <div className="lg:col-span-7 flex flex-col gap-2.5">
          {rest.slice(0, 3).map((item, idx) => {
            const ItemTag = typeof item.onClick === 'function' ? 'button' : 'div';
            return (
              <ItemTag
                key={item.label || idx}
                type={typeof item.onClick === 'function' ? 'button' : undefined}
                onClick={item.onClick}
                className={`flex w-full items-center justify-between gap-3 rounded-full border border-white/20 bg-white/10 px-5 py-3 text-left ${
                  typeof item.onClick === 'function'
                    ? 'cursor-pointer transition-colors hover:bg-white/20 active:scale-[0.99]'
                    : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-body font-medium text-white/90">{item.label}</p>
                  {item.sub && (
                    <p className="truncate text-micro text-white/75">{item.sub}</p>
                  )}
                </div>
                <p
                  className="shrink-0 text-section font-semibold tabular-nums text-white"
                  title={item.value !== undefined && item.value !== null ? String(item.value) : ''}
                >
                  {Number.isInteger(item.value) ? <AnimatedNumber value={item.value} /> : (item.value ?? '–')}
                </p>
              </ItemTag>
            );
          })}
        </div>
      </div>
    </section>
  );
}
