# BOPP ERP / Manufacturing CRM: Design Guide

**Basis of this guide.** `ui-style.md` plus nine reference screenshots. Source code was not provided, so any prop, column or field not named in `ui-style.md` is called "existing".

## A. Sample analysis

The screenshots came without labels, so matches to your links are by visible content. Only the Cello palette shows hex values; values marked ~ are my estimates by eye. Motion cannot be seen in still images, so it is listed as "implied". **No image shows the supply chain container tracking sample (27955125)**, so it is not analysed.

| Images | Product shown | Likely link |
|---|---|---|
| 1, 2 | "CelloTeam" CRM dashboard | Unclear (possibly 27958772) |
| 3 | Collage of SaaS marketing pages (Slasty, Cynly and others) | SaaS Website Design (26254463), likely |
| 4, 5 | "XpertERP" | ERP and CRM (24179734), likely |
| 6, 7 | "ORBIT" CRM | Orbit CRM (27529022) |
| 8 | "Peeps" HR dashboard | AI HR Management (27066768), likely |
| 9 | "Stackboard" task board | Unclear (possibly TaskTrail, 25923046; the name differs) |

### A1. CelloTeam (images 1, 2)
- **Layout:** floating icon rail, centered workspace pill, one large hero panel, then an activity heatmap beside a horizontal row of lead cards.
- **Color:** `#FFFFFF`, `#ECECEB`, `#FF6A00`, `#171719` (stated); hero gradient from orange to deep red and magenta.
- **Type:** Onest; very large figure (24) with a small caption.
- **Cards, charts:** very large radius, translucent metric pills with delta chips, barcode-style share bars, square heatmap, pill filters.
- **Icons, density:** thin outline icons; airy.
- **Motion (implied):** channel pill switching, horizontal card scroll.

### A2. SaaS marketing pages (image 3)
- **Layout:** nav, centered or split hero with a product screenshot, feature, pricing and testimonial blocks.
- **Color:** white with lavender and pale blue gradients; accents ~`#7C3AED` and ~`#4F5BD5`.
- **Type:** condensed serif headline (Slasty), geometric sans (Cynly).
- **Cards, charts:** tinted feature cards, soft shadows, pale bar charts with one highlighted bar.
- **Icons, density:** outline icons; very spacious. **Motion:** not visible.

### A3. XpertERP (images 4, 5)
- **Layout:** light labelled sidebar grouped by area, slim top bar, page title with actions, card grid, list pages and long sectioned forms; a three-step invoice form with a fixed footer.
- **Color:** white, pale grey, blue ~`#0B5FFF` accent; blue, violet and green charts.
- **Type:** neutral sans, small and compact.
- **Cards, tables, charts:** thin borders, small radius, stat chips with tinted icons, airy row tables with status tags, grouped bars and a donut.
- **Icons, density:** thin outline icons; dense lists, spacious forms. **Motion:** not visible.

### A4. Orbit CRM (images 6, 7)
- **Layout:** top pill navigation plus a floating icon rail, avatar strip, bento grid.
- **Color:** grey-blue canvas ~`#DCE0E8`, black ~`#111318`, periwinkle ~`#85A3DD`, coral ~`#FF808A`.
- **Type:** rounded geometric sans; large percentages.
- **Cards, tables, charts:** translucent rounded cards, needle bar chart with black value tags, gauge, block chart, donuts, table with dot status.
- **Icons, density:** outline icons in circles; medium. **Motion (implied):** tilted presentation and tooltips only.

### A5. Peeps (image 8)
- **Layout:** two-level dark sidebar, greeting header, underline tabs, dense bento grid.
- **Color:** near-black shell ~`#141414`, white cards, orange-red ~`#FF4A1C`, green, amber, blue.
- **Type:** neutral sans; large KPI numbers with "/100".
- **Cards, charts:** compact rounded cards, delta lines, timeline bar, dot matrix, area line, ranked list, inline AI suggestion.
- **Icons, density:** outline icons, colored icon tiles; very dense. **Motion (implied):** timer and radial progress.

### A6. Stackboard (image 9)
- **Layout:** no sidebar; greeting with a task count, three feature panels, tabs, four-column board, floating dock.
- **Color:** warm off-white ~`#F5F4F0`, black, blue button ~`#1F6FEB`, magenta and indigo gradients.
- **Type:** grotesque sans; small mono-style tags.
- **Cards, charts:** white cards with hairlines, gradient outline on highlighted cards, progress bar, priority bars.
- **Icons, density:** small outline icons; medium. **Motion (implied):** drag and drop, dock.

### Synthesis
| Shared pattern | Seen in | Use in an ERP/CRM? |
|---|---|---|
| Neutral canvas with white rounded panels | 1, 4, 6, 9 | Yes |
| Black as a strong action or selected state | 1, 6, 8, 9 | Yes |
| One vivid accent, used sparingly | 1, 4, 8 | Yes |
| Large figure, small label, delta chip | 1, 6, 8 | Yes, where the page already has the data |
| One expressive feature panel | 1, 9 | Yes, on the Dashboard only |
| Pill filters and underline tabs | 1, 4, 8, 9 | Yes |
| Dot or tag status | 4, 6, 8, 9 | Yes, with text |
| Sectioned forms with fixed footer | 5 | Yes, very useful |
| Translucency and blur | 1, 6 | No: costs performance and contrast |
| Marketing-style heroes and serif headlines | 3 | No, apart from the soft welcome on auth screens |

## B. Design direction: "Ink and Ember"

A calm, neutral working surface with near-black ink for actions and one ember orange for "where you are" and highlights.

- **From CelloTeam:** the palette, Onest, pill filters, and the gradient panel.
- **From XpertERP:** the labelled, grouped light sidebar, list page structure and sectioned forms. This is the closest sample to your product.
- **From Orbit:** black pill for the selected item, dot status, value tags on charts.
- **From Peeps and Stackboard:** underline tabs, compact KPI cards, restrained highlight states.

**The one signature element** is the *ember panel* at the top of the Dashboard. Everywhere else is white, grey and ink, so tables of orders and stock stay easy to scan.

Principles:
1. **Data first.** Lists and forms are dense and plain.
2. **Ink acts, ember points.** Primary buttons are ink. Orange marks the current location, focus and highlights. Text on orange is ink, never white.
3. **Status is separate from accent.** Warning is a mustard amber, and every status has a text label.
4. **Soft containers, tight contents.** 16px panel radius; 40px table rows.
5. **Motion explains change** and finishes within 280ms (charts 600ms).

If your company brand is blue, change the three `--color-accent*` tokens; nothing else depends on orange except the panel gradient.

## C. Design tokens

Paste after `@import "tailwindcss";` in `frontend/src/index.css`. Remove older duplicate `--color-*`, `--font-*` and `--shadow-*` declarations.

The `slate-*` and `indigo-*` overrides are a bridge: existing classes in the large page files pick up the new neutrals and ink without edits. **They also affect anything captured for PDF export**, so compare PDFs before and after.

```css
/* tokens:start */
@theme {
  --font-sans: "Onest Variable", Onest, Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-display: var(--font-sans);

  --color-slate-50: #f7f7f6;  --color-slate-100: #ececeb; --color-slate-200: #e2e2e0;
  --color-slate-300: #cfcfcd; --color-slate-400: #9b9ba1; --color-slate-500: #66666d;
  --color-slate-600: #4e4e55; --color-slate-700: #38383e; --color-slate-800: #27272b;
  --color-slate-900: #171719; --color-slate-950: #0e0e10;

  /* legacy indigo classes become ink */
  --color-indigo-50: #f7f7f6;  --color-indigo-100: #ececeb; --color-indigo-200: #e2e2e0;
  --color-indigo-300: #cfcfcd; --color-indigo-400: #9b9ba1; --color-indigo-500: #4e4e55;
  --color-indigo-600: #27272b; --color-indigo-700: #171719; --color-indigo-800: #171719;
  --color-indigo-900: #171719; --color-indigo-950: #0e0e10;

  --color-accent: #ff6a00;          /* fills and indicators; ink text on top */
  --color-accent-strong: #b84a00;   /* orange text, focus ring */
  --color-accent-soft: #fff1e6;

  --color-primary: #171719;
  --color-primary-dark: #0e0e10;
  --color-text: #171719;
  --color-muted: #5f5f66;
  --color-bg: #f2f2f0;
  --color-surface: #ffffff;

  --color-canvas: #f2f2f0;
  --color-sunken: #ececeb;
  --color-ink: #171719;
  --color-ink-secondary: #38383e;
  --color-ink-muted: #5f5f66;
  --color-line: #e2e2e0;
  --color-control: #86868e;

  --color-success: #047857;  --color-success-soft: #ecfdf5;
  --color-warning: #805b00;  --color-warning-soft: #fff8db;
  --color-danger:  #b4123c;  --color-danger-soft:  #fff0f2;
  --color-info:    #2f5597;  --color-info-soft:    #eef3fc;

  --color-stage-new: #86868e;
  --color-stage-contacted: #5f82c9;
  --color-stage-qualified: #27272b;
  --color-stage-negotiation: #d45800;
  --color-stage-won: #0f8a5f;
  --color-stage-lost: #c8102e;

  --text-micro: 0.6875rem;  --text-micro--line-height: 1rem;
  --text-label: 0.75rem;    --text-label--line-height: 1rem;
  --text-body: 0.875rem;    --text-body--line-height: 1.25rem;
  --text-section: 1rem;     --text-section--line-height: 1.5rem;
  --text-title: 1.375rem;   --text-title--line-height: 1.75rem;
  --text-kpi: 1.625rem;     --text-kpi--line-height: 2rem;
  --text-display: 1.75rem;  --text-display--line-height: 2.25rem;
  --text-hero: 3rem;        --text-hero--line-height: 1;

  --radius-chip: 6px;
  --radius-control: 10px;
  --radius-card: 16px;
  --radius-overlay: 20px;

  --shadow-raised: 0 1px 2px rgb(23 23 25 / 0.05);
  --shadow-float: 0 8px 24px rgb(23 23 25 / 0.10);
  --shadow-overlay: 0 24px 56px rgb(23 23 25 / 0.22);

  --ease-out-soft: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-in-soft: cubic-bezier(0.55, 0, 1, 0.45);
  --ease-in-out-soft: cubic-bezier(0.65, 0, 0.35, 1);

  --animate-row-in: row-in 200ms var(--ease-out-soft) both;
  --animate-shimmer: shimmer 1.4s linear infinite;
  @keyframes row-in { from { opacity: 0; transform: translateY(4px); } }
  @keyframes shimmer { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
}

:root {
  --z-sticky: 10; --z-topbar: 20; --z-fab: 30; --z-drawer: 40;
  --z-modal: 50;  --z-confirm: 60; --z-toast: 70;
}

@layer base {
  body { background: var(--color-canvas); color: var(--color-ink); }
  button { transition: color 150ms, background-color 150ms, border-color 150ms, opacity 150ms, transform 100ms; }
  :focus-visible { outline: 2px solid var(--color-accent-strong); outline-offset: 2px; }
  .on-dark :focus-visible { outline-color: var(--color-accent); }
}

@layer utilities {
  .rows-stagger > tr:nth-child(-n+12) { animation: var(--animate-row-in); }
  .rows-stagger > tr:nth-child(2)  { animation-delay: 20ms; }
  .rows-stagger > tr:nth-child(3)  { animation-delay: 40ms; }
  .rows-stagger > tr:nth-child(4)  { animation-delay: 60ms; }
  .rows-stagger > tr:nth-child(5)  { animation-delay: 80ms; }
  .rows-stagger > tr:nth-child(6)  { animation-delay: 100ms; }
  .rows-stagger > tr:nth-child(7)  { animation-delay: 120ms; }
  .rows-stagger > tr:nth-child(8)  { animation-delay: 140ms; }
  .rows-stagger > tr:nth-child(9)  { animation-delay: 160ms; }
  .rows-stagger > tr:nth-child(10) { animation-delay: 180ms; }
  .rows-stagger > tr:nth-child(11) { animation-delay: 200ms; }
  .rows-stagger > tr:nth-child(12) { animation-delay: 220ms; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 1ms !important; animation-delay: 0ms !important;
    animation-iteration-count: 1 !important; transition-duration: 1ms !important;
  }
}
/* tokens:end */
```

**Typography rules.** Onest (from image 2), weights 400 (body), 500 (labels, buttons), 600 (titles, KPI values). No 800. Use `tabular-nums` on all data. Sentence case throughout. Add `@fontsource-variable/onest` (font files only, no runtime code; needed so Electron works offline) and `@import "@fontsource-variable/onest";` in `index.css`. Check that `tabular-nums` and your currency symbol render correctly; if not, keep Inter.

| Role | Class |
|---|---|
| Page title | `text-title font-semibold text-ink` |
| Section title | `text-section font-semibold` |
| Body and table cell | `text-body` |
| Table header, field label | `text-label font-medium text-ink-muted` |
| KPI value | `text-kpi font-semibold tabular-nums` |
| Auth heading | `text-display font-semibold` |

**Spacing** uses the 4px scale: 4, 8, 12, 16, 20, 24, 32. Page padding is 16px on mobile and 24px from `md`. Section gap 16px. Table rows 40px. Controls 36px (44px on touch).

**Borders, blur, layers.** 1px `border-line` separates surfaces. No backdrop blur on scrims (`bg-slate-900/50` only). Use layers as `z-(--z-modal)`.

**Dark mode: light only for now.** The pages are large files with inline markup, so a partial dark theme is likely to leave white patches. Revisit after modal and table markup is extracted. The dark sidebar stays.

## D. Component specifications

Existing props, handlers, `id`, `name` and `data-*` values stay. Only classes and wrapper markup change.

### D1. Sidebar (light, after XpertERP)
- **Anatomy:** brand block, collapse button, CRM links, "Manufacturing" group, "Admin" group, logout.
- **Sizes:** expanded `w-64`, collapsed `w-20`, mobile drawer `w-72 max-w-[85vw]`. Items `h-10`.
- **Container:** `flex h-full flex-col border-r border-line bg-surface text-ink-secondary`
- **Group label:** `px-3 pt-5 pb-1 text-label font-medium text-ink-muted` (collapsed: `border-t border-line`)
- **Item:** `flex h-10 items-center gap-3 rounded-full px-3 text-body font-medium hover:bg-sunken`
- **Active:** `bg-ink text-white hover:bg-ink`, icon `text-accent`
- **States:** default, hover, focus-visible, active, collapsed (`size-10 justify-center`, `title` and `aria-label`).
- **Mobile:** hidden below `md`; left drawer closes on route change, scrim tap and Escape.

### D2. Top bar (mobile only)
No desktop top bar is added, since its search and notification buttons in the references have no function in your app.
`md:hidden sticky top-0 z-(--z-topbar) flex h-14 items-center gap-3 border-b border-line bg-surface px-4`, menu button `size-11` with `aria-label="Open navigation"` and `aria-expanded`, product name.

### D3. Page header (`PageHeader`)
- Anatomy: title, subtitle, actions. Drop any decorative section label above the title only if it repeats the sidebar item.
- Wrapper `flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`
- Title `text-title font-semibold text-ink`; subtitle `text-body text-ink-muted`; actions `flex flex-wrap gap-2`

### D4. Stat card (one system)
New `shared/ui/cards/StatCard.jsx`: `{ label, value, icon: Icon, trend, tone = 'neutral' }`. `SimpleStatCard`, `AccentStatCard` and `GradientMetricCard` become thin wrappers that keep their own props (`title` maps to `label`). Read each file first and keep any extra props such as `onClick`.
- **Grid** (`KpiStrip` and manufacturing stat rows): `grid grid-cols-2 gap-3 xl:grid-cols-4`; `xl:grid-cols-3` for three items with `max-xl:[&>*:last-child]:col-span-2`.
- **Card:** `min-w-0 rounded-card border border-line bg-surface p-4`
- **Icon tile:** `grid size-8 place-items-center rounded-control bg-sunken`
- Label row: `flex items-center gap-2 text-label font-medium text-ink-muted`, icon 16px
- Value: `mt-1 truncate text-kpi font-semibold tabular-nums` with `title={String(value)}`
- Trend: `text-label` in `text-success` or `text-danger`, with arrow icon and text
- **Tones** color only the icon: `text-ink | text-success | text-warning | text-danger`
- **States:** loading (skeleton cell), empty (`–`), clickable (`hover:bg-slate-50`, real `<button>` only if already clickable). No gradients, no hover lift.

**`HeroMetrics`** (new, Dashboard only, after CelloTeam): takes the four existing KPIs.
- Panel: `on-dark relative overflow-hidden rounded-overlay p-5 md:p-7 text-white bg-[radial-gradient(120%_140%_at_70%_0%,#b84a00_0%,#8f1d12_55%,#5c0b35_100%)]`
- Left: first KPI, `text-hero font-semibold tabular-nums`, label `text-body text-white/90`
- Right: the other three as rows `flex justify-between gap-3 rounded-full border border-white/20 bg-white/10 px-5 py-3`
- No backdrop blur; the gradient is static and darker than the reference so white text passes AA.

### D5. Filter bar (`FilterBar`)
`flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface p-2`
Search `flex-1 min-w-48` with leading icon; selects `w-full sm:w-44`. Below `sm` everything stacks full width.

### D6. Buttons
Base: `inline-flex h-9 pointer-coarse:h-11 items-center justify-center gap-2 rounded-full px-4 text-body font-medium active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50`

| Variant | Add |
|---|---|
| `PrimaryButton` | `bg-ink text-white hover:bg-slate-700` |
| `SecondaryButton` | `border border-line bg-surface text-ink-secondary hover:bg-sunken` |
| Destructive | `bg-danger text-white hover:brightness-90` |
| Icon | `size-9 pointer-coarse:size-11 px-0 text-ink-muted hover:bg-sunken` plus `aria-label` |

Sizes: small `h-8 px-2.5 text-label`, default, large `h-11`. Loading: spinner before the existing label, button disabled by the existing state. Forward `type`, `disabled` and rest props.

### D7. Inputs, selects, forms
- Control: `h-9 pointer-coarse:h-11 w-full rounded-control border border-control bg-surface px-3 text-body placeholder:text-ink-muted focus:border-accent-strong focus:outline-2 focus:outline-accent disabled:bg-sunken aria-invalid:border-danger`
- Textarea: same without fixed height, `min-h-24 py-2`
- Label: `mb-1 block text-label font-medium text-ink-secondary`
- Error: `mt-1 text-label text-danger`, linked with `aria-describedby`
- **Sections** (after XpertERP): group long forms under `text-section font-semibold` headings, with a fixed modal footer; keep field order and do not turn them into steps.
- Layout: `grid grid-cols-1 gap-4 sm:grid-cols-2`; long fields `sm:col-span-2`
- Keep native `<select>`. `DynamicConfigurator` uses the same classes.

### D8. Data tables (`EnterpriseGrid`)
| Part | Classes |
|---|---|
| `GridTableContainer` | `min-h-0 flex-1 overflow-auto rounded-card border border-line bg-surface` |
| `GridTableHeader` | `sticky top-0 z-(--z-sticky) bg-sunken` |
| `GridTableTh` | `h-9 whitespace-nowrap border-b border-line px-3 text-left text-label font-medium text-ink-muted` |
| `GridTableTbody` | `rows-stagger divide-y divide-line` |
| `GridTableTr` | `group hover:bg-accent-soft/60` |
| `GridTableTd` | `h-10 px-3 text-body text-ink-secondary` |

Numeric columns: `text-right tabular-nums`, set where the page passes `className`. Actions: always visible (never hover-only). Below `md` the table scrolls sideways (`min-w-[720px]` on the `table`), with the first column `sticky left-0 bg-surface`. Each primitive must merge the incoming `className` and forward rest props.

### D9. Status badges (`StatusBadge`)
`inline-flex items-center gap-1.5 rounded-chip px-2 py-0.5 text-label font-medium` plus a `size-1.5 rounded-full bg-current` dot.
Success `bg-success-soft text-success`; warning `bg-warning-soft text-warning`; danger `bg-danger-soft text-danger`; info `bg-info-soft text-info`; neutral `bg-sunken text-ink-secondary`. Keep the existing status-to-variant keys.

### D10. Pagination
`flex flex-wrap items-center justify-between gap-2 pt-1 text-label text-ink-muted`. Page buttons `size-8 pointer-coarse:size-11 rounded-control tabular-nums`; current `bg-ink text-white` with `aria-current="page"`. Prev/next icons have `aria-label`. Below `sm`: previous, "page of total", next.

### D11. Tabs
List `relative flex gap-1 overflow-x-auto border-b border-line` with `role="tablist"`. Tab `relative h-10 whitespace-nowrap px-3 text-body font-medium text-ink-muted`, `role="tab"`, `aria-selected`. Selected `text-ink` with a sliding 2px `bg-accent` indicator. Left and Right arrows move focus. Add the matching `role="tabpanel"`.

### D12. Modals and drawers
- **Modal anatomy:** scrim, panel, header (title, subtitle, close), scrolling body, sticky footer (`actions`).
- Scrim `fixed inset-0 z-(--z-modal) flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4`
- Panel `flex max-h-[92dvh] w-full flex-col rounded-t-overlay bg-surface shadow-overlay sm:rounded-overlay`
- Sizes (map to existing `size` keys): `sm:max-w-md`, `sm:max-w-2xl`, `sm:max-w-4xl`, `sm:max-w-6xl`
- Header/footer `px-5 py-3 border-line`; body `overflow-y-auto px-5 py-4`
- **Drawer:** same header and footer; panel `w-full sm:max-w-md`, full height, keeps `position`.
- **Accessibility:** `role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}`, Escape closes the top overlay only, focus is trapped and returns to the opener, body scroll lock stays.

`shared/ui/overlay/useOverlayA11y.js` (new). `onClose` is held in a ref so that typing in a form does not rerun the effect and steal focus:

```js
/* a11y:start */
import { useEffect, useRef } from 'react';

const stack = [];
const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function useOverlayA11y(isOpen, onClose, panelRef) {
  const closeRef = useRef(onClose);
  const openerRef = useRef(null);
  // captured during render, before any autoFocus inside the panel runs
  if (!isOpen) openerRef.current = null;
  else if (!openerRef.current) openerRef.current = document.activeElement;

  useEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    if (!isOpen) return undefined;
    const id = {};
    stack.push(id);
    const opener = openerRef.current;
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (panel && !panel.contains(document.activeElement)) panel.focus();
    });
    const onKey = (e) => {
      const panel = panelRef.current;
      if (!panel || stack[stack.length - 1] !== id) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current?.();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter((el) => el.getClientRects().length);
      if (!items.length) { e.preventDefault(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!panel.contains(active)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && (active === first || active === panel)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey, true);
      stack.splice(stack.indexOf(id), 1);
      opener?.focus?.();
    };
  }, [isOpen, panelRef]);
}
/* a11y:end */
```

### D13. Toasts
Region `fixed z-(--z-toast) inset-x-4 bottom-4 sm:left-auto sm:w-96 flex flex-col gap-2`. Keep the current corner if it differs. Toast `flex items-start gap-3 rounded-card border border-line bg-surface p-3 text-body shadow-float` with a type icon in the semantic color. Keep the `role` logic, the dismiss label, timing and the `app:toast` contract.

### D14. Confirm dialog
Modal at `sm:max-w-md`, `z-(--z-confirm)`, `role="alertdialog"`, `aria-describedby`. Footer: cancel (secondary), then confirm (primary or destructive, following the existing variant). Initial focus on cancel. Escape must run the existing cancel path so the pending promise or callback resolves. Keep the `app:confirm` payload.

### D15. Charts (recharts)
Panel `rounded-card border border-line bg-surface p-4`, title `text-section font-semibold`, plot height 280px (220px mobile).
Grid: `stroke="var(--color-line)" vertical={false}`. Axes: `tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#5f5f66' }}`. Bars: `radius={[3,3,0,0]} maxBarSize={32}`. Lines: `strokeWidth={2} dot={false}`. Tooltip: `contentStyle={{ borderRadius: 8, border: '1px solid #e2e2e0', boxShadow: '0 8px 24px rgb(23 23 25 / .1)', fontSize: 12 }}`. Stage series use `var(--color-stage-*)` and a text legend. A hovered value may show as an ink tag (`bg-ink text-white rounded-chip`), as in Orbit.

### D16. BOM tree
- Row: `flex min-h-10 items-center gap-2 rounded-chip pr-2 hover:bg-sunken`
- Indent: child list `ml-4 border-l border-line pl-3`
- Anatomy: chevron button (`aria-expanded`), type tag (RM, SF, FG as neutral badges with text), name, code, quantity and unit (`ml-auto tabular-nums`), actions.
- States: collapsed, expanded, selected (`bg-accent-soft`), leaf (spacer instead of chevron), loading, empty.
- Semantics: nested lists with disclosure buttons. Do not add `role="tree"` without full arrow-key support.
- Full-screen editor: sticky toolbar, `overflow-auto` body; on mobile actions wrap to a second line.

### D17. AI Copilot drawer
Button `fixed right-4 bottom-4 z-(--z-fab) size-12 rounded-full bg-ink text-accent shadow-float`, with `aria-label`. Panel `w-full sm:w-[400px]`, full height: header (title, clear, close), messages (`role="log" aria-live="polite"`), composer. User bubble `bg-ink text-white`; assistant `bg-sunken text-ink`. Give list pages `pb-16` below `md` so the button does not cover pagination.

### D18. Auth screens
Page `min-h-dvh grid place-items-center px-4 bg-[linear-gradient(180deg,#fff1e6_0%,#f2f2f0_55%)]`. Card `w-full max-w-sm rounded-overlay border border-line bg-surface p-6 sm:p-8`. Anatomy: product name, heading, one line of help, error banner (`role="alert"`, keeps `.animate-shake`), fields, primary button (`h-11 w-full`), divider, SSO buttons.

### D19. Empty, loading, error, skeleton
- **`EmptyState`** (new): icon 24px, title ("No leads yet"), one line, the page's existing create action. Filtered result: "No results match these filters".
- **`EmptyTableRow`:** keeps its props and `colSpan`, renders `EmptyState`.
- **Loading:** skeletons for first load; an inline spinner only inside buttons.
- **`Skeleton`** (new): `relative overflow-hidden rounded-chip bg-slate-200/70 after:absolute after:inset-0 after:animate-shimmer after:bg-linear-to-r after:from-transparent after:via-white/70 after:to-transparent`. Container gets `aria-busy="true"`.
- **`ErrorBanner`** (new): `flex items-center gap-3 rounded-card bg-danger-soft px-4 py-3 text-body text-danger`, `role="alert"`, existing message, "Try again" only where a reload function already exists.

## E. Screen-by-screen redesign

KPI names, columns and fields are whatever each page renders today. No new buttons, filters or data are added.

### E1. `/login`
```text
DESKTOP                                  MOBILE
              BOPP ERP                   | BOPP ERP          |
      +------------------------+         | Sign in           |
      | Sign in                |         | [error]           |
      | [error]                |         | Email   [_______] |
      | Email    [___________] |         | Password[_____][o]|
      | Password [________][o] |         | [    Sign in    ] |
      | [       Sign in      ] |         | ----- or -----    |
      | --------- or --------- |         | [     OIDC      ] |
      | [  OIDC  ] [  SAML   ] |         | [     SAML      ] |
      +------------------------+         |                   |
```
- **Changes:** stronger hierarchy, 44px fields, labelled password toggle.
- **Components:** auth card, inputs, `PrimaryButton`, `SecondaryButton`. Keep `id="email"`, `id="password"`.
- **Motion:** card fades in once; existing shake on error.

### E2. `/auth/sso/callback`
```text
DESKTOP                                  MOBILE
      +------------------------+         | BOPP ERP          |
      |       (spinner)        |         |     (spinner)     |
      |  Signing you in        |         |  Signing you in   |
      |  [error + back link]   |         |  [error]          |
      +------------------------+         |  [back link]      |
```
- **Changes:** same card as login, with a clear progress message and error state.
- **Components:** auth card, spinner, `ErrorBanner` (existing message and navigation only).
- **Motion:** spinner rotation; error fades in.

### E3. `/first-login-password`
```text
DESKTOP                                  MOBILE
      +------------------------+         | Set a new password|
      | Set a new password     |         | [existing fields] |
      | [existing fields]      |         | [strength bar]    |
      | [strength bar]         |         | [rules list]      |
      | [rules list]           |         | [ Update password]|
      | [ Update password    ] |         |                   |
      +------------------------+         |                   |
```
- **Changes:** rules in one readable list; consistent fields.
- **Components:** auth card, inputs, `PasswordStrengthMeter`, `PrimaryButton`.
- **Motion:** meter segments animate `scaleX`.

### E4. `/` Dashboard
```text
DESKTOP
+------+--------------------------------------------------+
| nav  | Executive dashboard            [existing actions]|
|      | ###### ember panel ############################# |
|      | # KPI 1 (very large)          ( KPI 2 )        # |
|      | #                             ( KPI 3 )        # |
|      | #                             ( KPI 4 )        # |
|      | ################################################ |
|      | +--------------------------+ +-----------------+ |
|      | | Pipeline / revenue chart | | Activity/alerts | |
|      | +--------------------------+ +-----------------+ |
|      | | Recent quotations        | | Actions / leads | |
|      | +--------------------------+ +-----------------+ |
+------+--------------------------------------------------+
MOBILE
| [=] BOPP ERP      |
| Title, actions    |
| ## KPI 1 ######## |
| ## (KPI 2) ###### |
| ## (KPI 3) ###### |
| ## (KPI 4) ###### |
| [chart]           |
| [quotations ->]   |
| [activity]        |
| [actions/leads]   |
```
- **Changes:** four stat cards become the ember panel; grid `grid-cols-1 lg:grid-cols-3`; page scrolls vertically; skeleton matches.
- **Components:** `PageHeader`, `HeroMetrics`, chart panel, `EnterpriseGrid`, `Skeleton`, `EmptyState`.
- **Motion:** page fade, count-up, chart entry, row stagger.

### E5. `/home`
```text
DESKTOP                                  MOBILE
+------+------------------------------+  | [=] BOPP ERP      |
| nav  |  Welcome                     |  | Welcome           |
|      |  existing message            |  | existing message  |
|      |  [ Go to dashboard ]         |  | [ Go to dashboard]|
+------+------------------------------+  |                   |
```
- **Changes:** left-aligned panel (`max-w-xl`), one clear link to `/`.
- **Components:** `PageHeader`, surface panel, `PrimaryButton` style on the existing link.
- **Motion:** page fade only.

### E6. `/security`
```text
DESKTOP
+------+--------------------------------------------------+
| nav  | Security center                [existing action] |
|      | [existing users / roles / permissions switcher]  |
|      | [search________] [filters v]                     |
|      | table ........................ status  actions   |
|      | showing x of y                        < 1 2 >    |
+------+--------------------------------------------------+
MOBILE
| [=] BOPP ERP      |
| Security center   |
| [section tabs ->] |
| [search]          |
| [filter]          |
| [table ->]        |
| <  page  >        |
```
- **Changes:** panels get one hierarchy; consistent table and filters. If panels are side by side today, keep that from `xl` and stack below.
- **Components:** `PageHeader`, `FilterBar`, `EnterpriseGrid`, badges, `Pagination`, modal, `PasswordStrengthMeter`.
- **Motion:** row stagger, modal, tab indicator if tabs exist.

### E7. `/unauthorized`
```text
DESKTOP                                  MOBILE
        +----------------------+         |                   |
        | (lock icon)          |         | (lock icon)       |
        | Access denied        |         | Access denied     |
        | existing explanation |         | explanation       |
        | [ Back to Dashboard ]|         | [Back to Dashboard]|
        +----------------------+         |                   |
```
- **Changes:** matches the auth card; one action.
- **Components:** `EmptyState` inside a card, `PrimaryButton`.
- **Motion:** single fade.

### E8. `/leads`
```text
DESKTOP
+------+--------------------------------------------------+
| nav  | Leads                                 [+ Create] |
|      | [ KPI | KPI | KPI | KPI ]                        |
|      | [search______] [status v] [filter v] [sort v]    |
|      | lead col | existing cols...   | status | actions |
|      | ................ scrolls inside ................ |
|      | showing x-y of z                      < 1 2 3 >  |
+------+--------------------------------------------------+
MOBILE
| [=] BOPP ERP      |
| Leads   [+]       |
| [KPI|KPI]         |
| [KPI|KPI]         |
| [search]          |
| [status][filter]  |
| [name* | cols ->] |
| <  page  >        |
```
- **Changes:** KPI cards, compact filters, sticky header and name column, sectioned create/edit modal.
- **Components:** all `PageShell` primitives, `EnterpriseGrid`, `StatusBadge` styling, `Modal`.
- **Motion:** row stagger, modal, count-up.

### E9. `/campaigns`
```text
DESKTOP
+------+--------------------------------------------------+
| nav  | Campaigns            [Picklists] [+ Create]      |
|      | [ KPI | KPI | KPI | KPI ]                        |
|      | [search______] [existing filters]                |
|      | campaign | existing cols...   | status | actions |
|      | showing x-y of z                        < 1 2 >  |
+------+--------------------------------------------------+
MOBILE
| [=] BOPP ERP      |
| Campaigns         |
| [Picklists][+]    |
| [KPI grid 2x2]    |
| [search/filters]  |
| [table ->]        |
| <  page  >        |
```
- **Changes:** picklist button becomes secondary so "Create" is the only primary.
- **Components:** `PageShell`, `EnterpriseGrid`, modals (CRUD and picklist).
- **Motion:** row stagger, modal.

### E10. `/quotations`
```text
DESKTOP
+------+--------------------------------------------------+
| nav  | Quotations                            [+ Create] |
|      | [ KPI | KPI | KPI | KPI ]                        |
|      | [search______] [existing filters]                |
|      | number | customer etc. |  amount> | status | act |
|      | showing x-y of z                        < 1 2 >  |
+------+--------------------------------------------------+
Create/edit modal (size xl): fields | line items table | totals box, right
MOBILE
| [=] BOPP ERP      |
| Quotations [+]    |
| [KPI grid]        |
| [search/filters]  |
| [no.* | cols ->]  |
| modal: full sheet,|
| items scroll ->,  |
| sticky footer     |
```
- **Changes:** right-aligned money, totals block with tabular figures, row actions (view, BOM, PDF, convert) with labels for screen readers.
- **Components:** `PageShell`, `EnterpriseGrid`, `Modal`. The PDF template element is **not restyled**.
- **Motion:** row stagger, modal; no animation on the exported element.

### E11. `/sales-orders`
```text
DESKTOP
+------+--------------------------------------------------+
| nav  | Sales orders                                     |
|      | [existing KPI cards]                         |
|      | [search______] [existing filters]                |
|      | order | existing cols |  amount> | status | view |
|      | showing x-y of z                        < 1 2 >  |
+------+--------------------------------------------------+
MOBILE
| [=] BOPP ERP      |
| Sales orders      |
| [KPI grid]        |
| [search/filters]  |
| [order* | ... ->] |
| detail: full sheet|
| [Download PDF]    |
```
- **Changes:** detail modal as a two-column definition list above the items table; PDF button in the footer.
- **Components:** `PageShell`, `EnterpriseGrid`, `Modal`.
- **Motion:** row stagger, modal.

### E12. `/invoices`
```text
DESKTOP
+------+--------------------------------------------------+
| nav  | Invoices                                         |
|      | [existing KPI cards]                         |
|      | [search______] [existing filters]                |
|      | invoice | existing cols | total> | status | act  |
|      | showing x-y of z                        < 1 2 >  |
+------+--------------------------------------------------+
MOBILE
| [=] BOPP ERP      |
| Invoices          |
| [KPI grid]        |
| [search/filters]  |
| [inv* | cols ->]  |
| detail: full sheet|
| [Export PDF]      |
```
- **Changes:** totals are the most prominent value in the detail view; status badge beside the invoice number.
- **Components:** `PageShell`, `EnterpriseGrid`, `Modal`. Export template unchanged.
- **Motion:** row stagger, modal.

### E13. `/materials`
```text
DESKTOP
+------+--------------------------------------------------+
| nav  | Material master                       [+ Create] |
|      | [ stat | stat | stat ]                           |
|      | [search______] [ All | RM | SF | FG ]            |
|      | code | name | type | existing cols | status | act|
+------+--------------------------------------------------+
MOBILE
| [=] BOPP ERP      |
| Materials  [+]    |
| [stat|stat]       |
| [stat     ]       |
| [search]          |
| [All|RM|SF|FG]    |
| [code* | ... ->]  |
```
- **Changes:** shared header and stat cards; type filter as segmented control with `aria-pressed`; archived rows muted with a text badge.
- **Components:** `PageHeader`, `StatCard`, `FilterBar`, `EnterpriseGrid`, `StatusBadge`, `Modal`, `DynamicConfigurator`, `EmptyState`.
- **Motion:** row stagger, modal.

### E14. `/inventory`
```text
DESKTOP
+------+--------------------------------------------------+
| nav  | Inventory                   [Export CSV] [other] |
|      | [ stat | stat | stat ]                           |
|      | Stock   Transactions   Purchase orders           |
|      | ----------------------------------------------   |
|      | [search______] [existing filters]                |
|      | material | on hand> | existing cols | low | act  |
+------+--------------------------------------------------+
MOBILE
| [=] BOPP ERP      |
| Inventory         |
| [Export CSV]      |
| [stats 2+1]       |
| [tabs ->]         |
| [search/filters]  |
| [material* | ->]  |
```
- **Changes:** real tabs; low stock shown as a warning badge with text; skeleton, empty and error states per tab.
- **Components:** `PageHeader`, `StatCard`, tabs, `FilterBar`, `EnterpriseGrid`, adjustment `Modal`, `Skeleton`, `ErrorBanner`.
- **Motion:** tab indicator, row stagger on first load, modal.

### E15. `/bom`
```text
DESKTOP list                             Full-screen editor
+------+------------------------------+  +------------------------------+
| nav  | Bill of materials [+ Create] |  | BOM name     [actions] [X]   |
|      | [ stat | stat | stat ]       |  |------------------------------|
|      | [search] [existing filters]  |  | v Finished good          qty |
|      | product | cols | status | act|  |   v Assembly             qty |
+------+------------------------------+  |       Component          qty |
                                         +------------------------------+
MOBILE
| [=] BOPP ERP      |
| BOM        [+]    |
| [stats]           |
| [search]          |
| [table ->]        |
| editor: full view,|
| 12px indent,      |
| actions wrap      |
```
- **Changes:** consistent states; tree rows get guide lines and aligned quantities. Keep `?open=<id>` behavior.
- **Components:** `PageHeader`, `StatCard`, `EnterpriseGrid`, `Modal`, `BOMTreeView`, `AddAssemblyModal`.
- **Motion:** editor fades in; child rows fade and slide 4px; chevron rotates.

### E16. `/bom/:id`
```text
DESKTOP
+------+--------------------------------------------------+
| nav  | < Back   BOM name  [status]     [existing actions]|
|      | [variant selector]                                |
|      | +------------------------------+ +--------------+ |
|      | | BOM tree / components        | |Characteristics||
|      | |                              | |Revisions     | |
|      | +------------------------------+ +--------------+ |
+------+--------------------------------------------------+
MOBILE
| [=] BOPP ERP      |
| < name [status]   |
| [variant v]       |
| [tree]            |
| [characteristics] |
| [revisions]       |
```
- **Changes:** variant selector always above the content it controls; side column from `xl`, stacked below. If these are tabs today, keep tabs.
- **Components:** header, `BOMEditor`, `BOMTreeView`, `CharacteristicsDisplay`, `CharacteristicsSelector`, `BOMRevisionHistoryEnhanced`, `StatusBadge`.
- **Motion:** content fade on variant change (opacity only, no remount), tree disclosure.

### E17. `/admin/config`
```text
DESKTOP
+------+--------------------------------------------------+
| nav  | Dynamic configuration center                     |
|      | Characteristics   Classes   Company profile      | sticky
|      | ---------------                                  |
|      | [active manager: toolbar, table or form]         |
+------+--------------------------------------------------+
MOBILE
| [=] BOPP ERP      |
| Configuration     |
| [tabs ->]         |
| [toolbar]         |
| [table -> / form  |
|  one column]      |
```
- **Changes:** underline tabs; forms capped at `max-w-3xl`. Keep any further tabs or sections the page renders.
- **Components:** tabs, `EnterpriseGrid`, inputs, modals, `EmptyState`.
- **Motion:** tab indicator slide; panel fade.

`*` is a redirect to `/`, not a screen. Nothing changes.

## F. Motion system

**Principles.** Motion shows where something came from or what changed. Exits are faster than entrances. Nothing delays input or data. Animate only `transform` and `opacity` (color transitions on hover are fine).

| Token | Value |
|---|---|
| `instant` / `fast` / `base` / `slow` / `chart` | 100 / 150 / 200 / 280 / 600ms |
| `ease.out` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| `ease.in` | `cubic-bezier(0.55, 0, 1, 0.45)` |
| `ease.inOut` | `cubic-bezier(0.65, 0, 0.35, 1)` |
| `spring.snappy` | stiffness 500, damping 40, mass 0.8 |
| `spring.panel` | stiffness 380, damping 38, mass 1 |

| Element | Spec |
|---|---|
| Page transition | Enter only, opacity 0 to 1, 200ms. Opacity only, so `position: fixed` children are not displaced. |
| Sidebar collapse | Width changes at once (no width animation); labels fade in over 150ms. |
| Mobile nav drawer | `x: -100%` to 0 with `spring.panel`; scrim 150ms. |
| Modal | Scrim opacity 150ms; panel opacity, `y: 8`, `scale: 0.98` over 200ms; exit 150ms. |
| Drawer / AI Copilot | Translate from its edge, `spring.panel`; exit 150ms `ease.in`. |
| Table rows | CSS `row-in`, 20ms step, first 12 only. |
| Card hover / press | Color change only; clickable cards `active:scale-[0.99]`. Static cards do not react. |
| Button | Color 150ms; `active:scale-[0.98]` 100ms. |
| Tab indicator | `layoutId` with `spring.snappy`. |
| KPI count-up | 600ms `ease.out`, integers only, on mount and on value change. |
| Chart entry | recharts `animationDuration={600}`, off for reduced motion. This animates SVG geometry, the one exception to the transform rule. |
| Skeleton | Pseudo-element `translateX`, 1.4s linear. |
| Toast | Enter `y: 12` and opacity, 200ms; exit opacity and `x: 16`, 150ms. |
| BOM tree | Children opacity and `y: -4`, 150ms; collapse is instant; chevron rotates 150ms. |

`frontend/src/shared/motion/motion.js`:

```js
/* motion:start */
export const ease = { out: [0.22, 1, 0.36, 1], in: [0.55, 0, 1, 0.45], inOut: [0.65, 0, 0.35, 1] };
export const duration = { instant: 0.1, fast: 0.15, base: 0.2, slow: 0.28, chart: 0.6 };
export const spring = {
  snappy: { type: 'spring', stiffness: 500, damping: 40, mass: 0.8 },
  panel: { type: 'spring', stiffness: 380, damping: 38, mass: 1 },
};
const exit = { duration: duration.fast, ease: ease.in };
const enter = { duration: duration.base, ease: ease.out };

export const page = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: enter } };
export const scrim = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: duration.fast } },
  exit: { opacity: 0, pointerEvents: 'none', transition: exit },
};
export const dialog = {
  hidden: { opacity: 0, y: 8, scale: 0.98 },
  visible: { opacity: 1, y: 0, scale: 1, transition: enter },
  exit: { opacity: 0, y: 4, scale: 0.99, transition: exit },
};
export const drawer = (side = 'right') => {
  const axis = side === 'left' || side === 'right' ? 'x' : 'y';
  const off = side === 'left' || side === 'top' ? '-100%' : '100%';
  return {
    hidden: { [axis]: off },
    visible: { [axis]: 0, transition: spring.panel },
    exit: { [axis]: off, transition: exit },
  };
};
export const toast = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: enter },
  exit: { opacity: 0, x: 16, transition: exit },
};
export const treeChildren = {
  hidden: { opacity: 0, y: -4 },
  visible: { opacity: 1, y: 0, transition: { duration: duration.fast, ease: ease.out } },
};
/* motion:end */
```

`frontend/src/shared/motion/PageTransition.jsx`:

```jsx
/* page:start */
import { motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { page } from './motion';

export default function PageTransition({ children }) {
  const { pathname } = useLocation();
  // one key for every BOM id, so moving between BOMs does not remount the page
  const key = pathname.replace(/^\/bom\/[^/]+$/, '/bom/:id');
  return (
    <motion.div key={key} variants={page} initial="hidden" animate="visible"
      className="flex min-h-0 flex-1 flex-col">
      {children}
    </motion.div>
  );
}
/* page:end */
```

`frontend/src/shared/motion/AnimatedNumber.jsx`:

```jsx
/* number:start */
import { animate, useReducedMotion } from 'framer-motion';
import { useLayoutEffect, useRef } from 'react';
import { duration, ease } from './motion';

export default function AnimatedNumber({ value, format = String }) {
  const ref = useRef(null);
  const previous = useRef(0);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const node = ref.current;
    if (reduced) { node.textContent = format(value); previous.current = value; return undefined; }
    node.textContent = format(previous.current);
    const controls = animate(previous.current, value, {
      duration: duration.chart,
      ease: ease.out,
      onUpdate: (v) => { previous.current = Math.round(v); node.textContent = format(previous.current); },
    });
    return () => controls.stop();
  }, [value, format, reduced]);

  return (<><span aria-hidden="true" ref={ref} /><span className="sr-only">{format(value)}</span></>);
}
/* number:end */
```
Use it only when `Number.isInteger(value)`; pre-formatted strings render as they are.

**Rules.** Wrap the app once in `<MotionConfig reducedMotion="user">`. No `layout` prop on tables, trees or page containers. No stagger beyond 12 rows. No looping animation except spinners and skeletons. Skip entrances for data refreshes. Modal exit animation plays only if the page keeps `<Modal isOpen={…}>` mounted; do not rewrite page logic to get it.

## G. Responsive and accessibility

| Width | Shell | Pages |
|---|---|---|
| under 640 | top bar and drawer | one column; KPIs 2-up; bottom-sheet modals |
| 640 (`sm`) | top bar and drawer | header in a row; two-column forms |
| 768 (`md`) | sidebar rail or full | 24px padding |
| 1024 (`lg`) | sidebar | dashboard 2+1 columns |
| 1280 (`xl`) | sidebar | KPI cards four-up; BOM side column |

- **Touch targets:** 44px on coarse pointers; 32px minimum with a mouse.
- **Contrast:** WCAG AA, 4.5:1 for text, 3:1 for large text, control borders and chart marks. Never use `text-slate-400` for text on white.
- **Focus:** 2px dark-orange outline, 2px offset; the lighter accent on the ember panel. Never remove it without a replacement. In scrolling tables use `-outline-offset-2` if it clips.
- **Keyboard:** everything clickable is a button or link; logical tab order; Escape closes the top overlay; Enter submits forms as today.
- **Also:** `aria-label` on icon buttons, including the password toggle; `aria-current` on navigation and pagination; status never by color alone.

## H. Performance guardrails

**Targets:** 60fps for transitions on your lowest-spec machine; no long task over 50ms caused by animation; layout shift near zero when skeletons resolve; added JavaScript under 50KB gzipped. Record the current build sizes before Phase 1.

**Avoid:** `backdrop-blur` on large areas; `transition-all`; animating width, height, top or left; `AnimatePresence` around whole tables or trees; new chart, UI or icon libraries; CSS newer than Electron 26's Chromium 116 (for example `@starting-style`).

**Large page files:** do not add state for hover or animation in them; do not declare components inside page components (it remounts inputs and loses focus); keep extracted pieces at module level; do not add `key`s that change on each render.

**PDF export:** never animate or restyle export templates. Check which capture library `downloads.js` uses: plain `html2canvas` cannot read the `oklch()` colors Tailwind v4 uses by default.

## I. Fixes for Section 10

| Problem | Fix | Phase |
|---|---|---|
| Blue vs indigo primary | One ink primary with an ember accent; `--color-primary` repointed; `indigo-*` aliased to ink | 1 |
| No mobile navigation | Rail hidden under `md`; top bar plus drawer (D1, D2) | 3 |
| Modal/Drawer accessibility | `useOverlayA11y`, dialog roles, `aria-modal` (D12) | 2 |
| Monolithic page files | Move modal and detail **markup** into presentational components; state and handlers stay in the page | 6 |
| Dashboard skeleton not responsive | Use the loaded layout's grid classes (E4) | 5 |
| Inconsistent loading/empty/error | `Skeleton`, `EmptyState`, `ErrorBanner` (D19) | 2, 7 |
| Password toggle unlabelled | `aria-label={showPwd ? "Hide password" : "Show password"}` | 4 |
