# BOPP ERP UI and UX guide

This is the reference for the current interface and future UI work. The theme tokens in `frontend/src/index.css` are the source of truth for colors, spacing and motion. Shared components define the default behavior. Review individual screens for local overrides.

## Design direction

"Glacier and ember": a calm ice blue and white workspace, a deep midnight navigation rail, and warm orange used only where the user should act or look. Premium comes from alignment, spacing, crisp type and consistent states, not from effects.

Rules that hold on every screen:

- About 85% white and ice, 10% navy, 5% orange, golden orange and highlight combined.
- One primary (orange) button per view or overlay. Everything else is secondary or ghost.
- Orange means "act". Golden orange means "notice". Cobalt highlight means "you are here" (links, focus, selection, active tabs).
- The signature element is the ember line: a 3px golden orange to orange bar marking the active navigation item, the page header's key KPI and nothing else.
- No glass blur, glowing borders, gradient text or decorated table rows.

## Visual tokens

Define these in `frontend/src/index.css`. Never put raw hex values in components.

| Role | Token | Value |
| --- | --- | --- |
| Canvas | `--color-canvas` | `#f4f9fd` |
| Surface | `--color-surface` | `#ffffff` |
| Recessed, table header | `--color-sunken` | `#e8f3fb` |
| Ice blue fill | `--color-ice` | `#c9e6f8` |
| Text | `--color-ink` | `#0e1b2c` |
| Secondary text | `--color-ink-secondary` | `#2f4158` |
| Muted text | `--color-ink-muted` | `#526278` |
| Divider | `--color-line` | `#d8e6f1` |
| Input border | `--color-control` | `#6f839b` |
| Navigation | `--color-nav` | `#0c1e36` |
| Navigation text | `--color-nav-muted` | `#a9c6e0` |
| Navigation active | `--color-nav-active` | `#18365c` |
| Orange (primary action) | `--color-brand` | `#f26b1d` |
| Orange hover | `--color-brand-hover` | `#ff812f` |
| Text on orange | `--color-on-brand` | `#0e1b2c` |
| Orange tint | `--color-brand-soft` | `#fff0e6` |
| Golden orange | `--color-accent` | `#f5a524` |
| Orange or gold text | `--color-accent-strong` | `#a34100` |
| Golden tint | `--color-accent-soft` | `#fff3da` |
| Highlight (cobalt) | `--color-highlight` | `#1d5fe0` |
| Highlight tint | `--color-highlight-soft` | `#e7eefd` |

Change from the old theme: primary buttons use **dark ink on orange**. White on this orange fails WCAG AA.

### Status colors

Orange is now the brand, so warning must not look like a button. Always pair status with an icon and a label.

| Status | Text | Background | Icon |
| --- | --- | --- | --- |
| Success | `#0f6b4f` | `#e3f5ee` | check circle |
| Warning | `#7a5200` | `#fff6cc` | triangle |
| Danger | `#b4232f` | `#fdeaec` | octagon |
| Info | `#1a54c4` | `#e7eefd` | info circle |

### Chart series

Use in this order: `#1d5fe0`, `#d95a0b`, `#0f7f8c`, `#a87000`, `#526278`. Label series directly; do not rely on color.

### Typography

Keep Onest through `--font-sans`.

| Utility | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| `text-display` | 28 / 34px (24 / 30 on mobile) | 650 | Page title |
| `text-kpi` | 30 / 36px | 600 | KPI value |
| `text-section` | 17 / 24px | 600 | Section heading |
| `text-body` | 14 / 21px | 400 | Content, tables |
| `text-label` | 12.5 / 18px | 500 | Supporting text |

Use sentence case, tabular numerals for figures, and the workspace formatters for dates and currency. Inputs use 16px on touch devices to prevent zoom.

### Spacing, shape and depth

- Spacing steps: 4, 8, 12, 16, 24, 32px. Page padding 16px mobile, 24px tablet, 32px desktop.
- Radii: chips 6px, controls 8px, cards 12px, overlays 16px.
- `shadow-raised`: `0 1px 2px rgb(12 30 54 / .06)` plus a `--color-line` border.
- `shadow-float`: `0 8px 24px rgb(12 30 54 / .12)`.
- `shadow-overlay`: `0 24px 64px rgb(12 30 54 / .24)`.

## Component specifications

| Component | Specification |
| --- | --- |
| Primary button | Orange fill, ink text, 600 weight, 36px high (44px touch). Hover `--color-brand-hover`. Pressed moves 1px down. |
| Secondary button | White, `--color-control` border, ink text. Hover ice tint. |
| Ghost button | No border, secondary ink. Hover `--color-sunken`. |
| Destructive button | Danger fill, white text, only inside a confirmation. |
| Input, select | 36px, white, control border, label above. Errors show danger border and a message below. |
| Focus | 2px cobalt outline, 2px offset. On the navy rail use `#c9e6f8`. |
| Disabled | Sunken fill, muted text, no shadow. Explain why when it is not obvious. |
| Loading button | Keeps its width, shows a spinner, blocks repeat clicks. |
| Card | White, line border, 12px radius, 16 to 20px padding. No hover lift unless clickable. |
| Badge | Soft fill, matching text, 6px radius, icon for status. |
| Tabs | Ink text, 2px cobalt underline on the active tab. |

## Application shell

- `frontend/src/app/layouts/DashboardLayout.jsx` contains the navigation, top bar, search and route content.
- `Sidebar.jsx` provides the midnight navigation rail (248px, 68px collapsed), grouped destinations, collapsed mode and table density selector. The active item has a `--color-nav-active` fill, white text and the ember line on its left edge. `MobileNav.jsx` provides the mobile drawer.
- The top bar is white, 60px high with a bottom divider, and shows the current destination and a wide workspace search. Search opens with Ctrl or Command + K.
- Keep navigation stable while changing routes. Use visible labels for destinations and accessible names for icon controls.
- Avoid double padding. CRM pages use `PageRoot` for content spacing. Manufacturing pages retain their own layout while being migrated.

## Pages and components

### CRM lists

Leads, campaigns, quotations, sales orders and invoices use shared layout components in `frontend/src/shared/ui/layout/PageShell.jsx`.

1. Show section context, title, description and the main action.
2. Place optional KPI cards below the header.
3. Use a wrapping filter bar with search, filters, saved views, export and clear filters.
4. Render records with `frontend/src/shared/design/EnterpriseGrid.jsx`. Header uses `--color-sunken` and stays sticky. Rows are 44px comfortable, 34px compact, with line dividers and no zebra stripes. Hover uses `#f4f9fd`; selection uses `--color-highlight-soft`. Keep identifiers visible and linked in cobalt, align numeric values right and use text with status colors.
5. Show pagination and the result count. Distinguish empty records, no matches and failed requests.

The sidebar density selector changes shared grid row heights between comfortable and compact. The preference is stored on the device. Touch devices retain larger row heights.

### Dashboard

`frontend/src/features/crm/dashboard/pages/DashboardPage.jsx` composes the workspace header, KPI cards and widgets. `DashboardInsights.jsx` provides the activity trend and pipeline mix.

- Use a responsive grid with larger charts alongside smaller summaries and queues.
- Use the chart series order above. Keep labels and values visible.
- Desktop layout on a 12 column grid; stack in this order on mobile:

```text
| Title and date range                 [Primary action] |
| KPI (3)     | KPI (3)     | KPI (3)     | KPI (3)     |
| Activity trend (8)                      | Pipeline (4)|
| Work queue (8)                          | Alerts (4)  |
```

- KPI cards show label, value, change with arrow and comparison period. Only the most important one carries the ember line. No gradient card fills.
- Show the last update time after a successful response. Offer retry on failure and retain previously loaded data where available.
- Show unavailable values as a dash. Never invent chart data or imply a successful refresh.
- Keep widget visibility configurable through the existing widget controls.

### Forms and overlays

- Use `shared/ui/forms` for custom fields and activity history. Group long forms by purpose and keep labels visible.
- Use `shared/ui/overlay/Modal.jsx` for focused tasks and `Drawer.jsx` for contextual details. Keep actions predictable and preserve entered values after a failed save.
- Use the shared confirmation and toast components for feedback. Ensure focus returns to the triggering control when overlays close.
- Keep optional fields and infrequent actions available on demand.

### Manufacturing and configuration

- Materials and inventory should use compact tables, clear quantities and consistent status labels.
- BOM views should preserve tree hierarchy, variant context and revision information. Use a split pane where space permits and stack sections on narrow screens.
- Configuration screens should use labelled tabs and the shared form controls.
- Some manufacturing screens still use local styles. Migrate these to the shared tokens and components as they are updated.

### Feedback

Use `EmptyState`, `Skeleton`, `ErrorBanner` and `RouteErrorBoundary` from `shared/ui/feedback` where appropriate. Provide a useful next action for an empty or failed view. Keep status messages readable and avoid relying on color alone.

## Responsive behavior and accessibility

- Review at 360, 768, 1024 and 1440 pixels. Stack cards and actions when space is limited.
- Scroll wide tables inside their containers. Preserve access to the first identifying column and row actions.
- Provide keyboard navigation, visible focus, semantic headings and labels for icon buttons.
- Aim for 44px touch targets on coarse pointers and WCAG AA contrast. Check zoom, long labels and reduced motion preferences.

## Motion and performance

- Timing: hover 120ms, menus 180ms, drawers and modals 240ms, using `cubic-bezier(.2,.8,.2,1)`. No entrance animation on page load.

- Prefer opacity and transforms. Respect reduced motion preferences.
- Keep route components lazy loaded and use `routePreloaders.js` for likely destinations.
- Cancel obsolete requests and debounce remote search. Avoid animating every table row.
- Load heavy export libraries on demand. Use server pagination for large datasets where supported.
- Measure route load time, request duration, rendering cost and bundle size on representative data. Record the device and network conditions. Proposed targets are under 200ms for common local interactions and under 2.5 seconds for initial usable content.

## Implementation order

Ship each phase separately and compare screenshots before and after.

1. **Tokens.** Replace values in `index.css`; add `ice`, `highlight`, `on-brand` and `brand-hover`. Search for hard coded hex and old indigo, teal and cream classes. Remap teal usage to highlight or the chart series, then remove the teal tokens.
2. **Shared controls.** Buttons, inputs, badges, tabs, `Modal`, `Drawer`, toasts and feedback states.
3. **Shell.** `DashboardLayout`, `Sidebar`, `MobileNav`.
4. **Lists.** `PageShell` and `EnterpriseGrid`, then check all five CRM lists.
5. **Dashboard.** `DashboardPage` and `DashboardInsights`.
6. **Manufacturing and configuration.** Remove local styles screen by screen.
7. **Documents.** Check previews and PDF exports, which may not read CSS variables.

A phase is done when it uses only tokens, has hover, focus, disabled, loading, empty and error states, and passes the checklist below. This is a visual redesign: do not change routes, data handling or permissions.

## Review checklist

- Check desktop and mobile navigation, headers, tables and overlays.
- Confirm each view has one primary button and no white text on orange or gold.
- Verify loading, empty, error and retry states with real data.
- Review keyboard focus, contrast, zoom and reduced motion.
- Confirm workspace terminology, currency and date formatting.
- Inspect document previews and PDF exports after shared style changes.
- Record performance measurements and remaining local style overrides.
