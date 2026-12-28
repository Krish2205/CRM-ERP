# UI & UX Architecture Documentation (`ui-style.md`)

> **Scope**: Documentation of the current UI, layout, workflows, components, design system, and technical boundaries of the BOPP ERP / Manufacturing CRM application. **Section 10** records implementation notes that affect visual consistency.

---

## 1. Project Overview

### What the Application Does
The application is an **Enterprise CRM & Manufacturing ERP (BOPP ERP)** desktop/web application. It combines:
- **CRM**: Dashboard analytics, Campaigns, Leads, Quotations (with PDF export), Sales Orders, and Invoices (with PDF export).
- **Manufacturing ERP**: Material Master (Raw Materials, Semi-Finished, Finished Goods), Inventory (stock levels, transactions, low-stock purchase orders), and Bill of Materials (BOM management, multi-level BOM tree, variant-isolated BOM details, revision history, characteristics).
- **Administration & Security**: Dynamic Configuration Center (Characteristics, Characteristic Classes, Company Profiles, CRM Picklists), Security Center (users, roles, permissions), and Authentication (Email/Password, OIDC/SAML SSO, First-login password change).
- **AI Copilot**: Floating assistant drawer (`AICopilotDrawer.jsx`) for workspace briefings and conversational queries.

### Tech Stack & Versions
- **Desktop Wrapper**: Electron `^26.2.0` (runs Vite dev server + Electron in `package.json`)
- **Frontend Framework**: React `^19.2.4`, React DOM `^19.2.4`
- **Build Tool**: Vite `^7.2.4` (`@vitejs/plugin-react ^5.1.1`)
- **Routing**: `react-router-dom ^7.13.0` (`HashRouter` in `frontend/src/main.jsx`)
- **Styling**: Tailwind CSS `^4.1.18` (`@tailwindcss/vite ^4.1.18`, `autoprefixer ^10.4.24`, `postcss ^8.5.6`)
- **Icons**: `lucide-react ^0.563.0`
- **Charts**: `recharts ^3.7.0`
- **Drag & Drop**: `@hello-pangea/dnd ^18.0.1`
- **Animation**: `framer-motion ^12.34.0` (installed in `frontend/package.json`)
- **PDF / Export**: `jspdf ^4.2.1`, `html2canvas ^1.4.1`, `html2canvas-pro ^2.0.4`
- **HTTP Client**: `axios ^1.7.9`
- **Backend**: Python / FastAPI (referenced in `package.json` `ci:backend` and `frontend/src/shared/api/httpClient.js` defaulting to `http://localhost:8000/api/v1`)
- **Package Manager**: `npm` (root `package.json` + `frontend/package.json`)

### Folder Structure
```text
CRM/
├── package.json                  # Root scripts (concurrently, electron, ci:frontend, ci:backend)
├── backend/                      # FastAPI + SQLAlchemy + Alembic backend
├── electron/                     # Electron main process
└── frontend/
    ├── package.json              # Frontend dependencies & scripts (dev, build, lint, preview, qa)
    └── src/
        ├── main.jsx              # Entry point (HashRouter, ConfirmDialogProvider, ToastProvider)
        ├── index.css             # Tailwind v4 @import, CSS variables, @layer components/utilities
        ├── app/
        │   ├── layouts/          # DashboardLayout.jsx, Sidebar.jsx
        │   └── router/           # AppRouter.jsx, routePreloaders.js
        ├── features/
        │   ├── admin/configuration/pages/  # Configuration center & workspace/custom-field managers
        │   ├── ai-assistant/               # aiApi.js, AICopilotDrawer.jsx
        │   ├── auth/                       # AuthProvider, Login, SSO, FirstLogin, SecurityCenter, AccessDenied
        │   ├── crm/                        # dashboard, home, campaigns, leads, quotations, sales-orders, invoices
        │   └── manufacturing/              # bom, inventory, materials
        └── shared/
            ├── api/              # httpClient.js
            ├── design/           # EnterpriseGrid.jsx
            ├── lib/              # downloads.js, errors.js, formatters.js
            └── ui/               # cards/, feedback/, forms/, layout/, overlay/
```

---

## 2. Screens and Routes Inventory

All routes are defined in `frontend/src/app/router/AppRouter.jsx` inside `HashRouter` (`frontend/src/main.jsx`).

| Route Path | Screen / Component | File Path | Access | Required Permission | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/login` | `LoginPage` | `frontend/src/features/auth/pages/LoginPage.jsx` | Public | None | Email/password login and OIDC/SAML SSO triggers |
| `/auth/sso/callback` | `SSOCallbackPage` | `frontend/src/features/auth/pages/SSOCallbackPage.jsx` | Public | None | Handles OIDC code/state exchange and SAML token callback |
| `/first-login-password` | `FirstLoginPasswordChangePage` | `frontend/src/features/auth/pages/FirstLoginPasswordChangePage.jsx` | Protected | Authenticated (`must_change_password`) | Forces initial password update before accessing app |
| `/` | `DashboardPage` (inside `DashboardLayout`) | `frontend/src/features/crm/dashboard/pages/DashboardPage.jsx` | Protected | `dashboard:read` | Executive CRM & ERP summary, KPIs, charts, recent quotes/leads |
| `/home` | `HomePage` | `frontend/src/features/crm/home/pages/HomePage.jsx` | Protected | `dashboard:read` | Welcome card with link to `/` |
| `/security` | `SecurityCenterPage` | `frontend/src/features/auth/pages/SecurityCenterPage.jsx` | Protected | `dashboard:read` (manage requires `users:update`) | User, role, and permission management |
| `/unauthorized` | `AccessDeniedPage` | `frontend/src/features/auth/pages/AccessDeniedPage.jsx` | Protected | None | Shown when user lacks `requiredPermission` |
| `/leads` | `LeadsPage` | `frontend/src/features/crm/leads/pages/LeadsPage.jsx` | Protected | `leads:read` | Lead CRUD, filtering, pagination, detail/edit modals |
| `/campaigns` | `CampaignsPage` | `frontend/src/features/crm/campaigns/pages/CampaignsPage.jsx` | Protected | `campaigns:read` | Campaign CRUD, picklist management modal, filtering |
| `/quotations` | `QuotationsPage` | `frontend/src/features/crm/quotations/pages/QuotationsPage.jsx` | Protected | `quotations:read` | Quotation CRUD, BOM item linking, PDF export, convert to Sales Order/Invoice |
| `/sales-orders` | `SalesOrdersPage` | `frontend/src/features/crm/sales-orders/pages/SalesOrdersPage.jsx` | Protected | `quotations:read` | Sales Order list, detail modal, PDF download |
| `/invoices` | `InvoicesPage` | `frontend/src/features/crm/invoices/pages/InvoicesPage.jsx` | Protected | `invoices:read` | Invoice list, detail modal, PDF export |
| `/materials` | `MaterialMasterPage` | `frontend/src/features/manufacturing/materials/pages/MaterialMasterPage.jsx` | Protected | `materials:read` | Material Master CRUD (RM/SF/FG), archive/restore, characteristics |
| `/inventory` | `InventoryPage` | `frontend/src/features/manufacturing/inventory/pages/InventoryPage.jsx` | Protected | `materials:read` | Stock levels, transactions, purchase orders, CSV export, stock adjustment modal |
| `/bom` | `BOMManagementPage` | `frontend/src/features/manufacturing/bom/pages/BOMManagementPage.jsx` | Protected | `bom:read` | BOM list, create BOM modal, full-screen BOM tree editor |
| `/bom/:id` | `BOMDetailsPage` | `frontend/src/features/manufacturing/bom/pages/BOMDetailsPage.jsx` | Protected | `bom:read` | Variant-isolated BOM details, editor, revision history |
| `/admin/config` | `ConfigurationMasterPage` | `frontend/src/features/admin/configuration/pages/ConfigurationMasterPage.jsx` | Protected | `config:read` | Tabbed admin center: Characteristics, Classes, Company Profile, Workspace, Custom Fields |
| `*` | Redirect | `frontend/src/app/router/AppRouter.jsx` | Any | — | Redirects unknown routes to `/` |

### Key Modals & Drawers
- **Confirm Dialog**: `ConfirmDialogProvider` (`frontend/src/shared/ui/feedback/ConfirmDialogProvider.jsx`) — global confirmation modal triggered via `app:confirm` custom event.
- **Toast Notifications**: `ToastProvider` (`frontend/src/shared/ui/feedback/ToastProvider.jsx`) — global toast stack triggered via `app:toast` custom event.
- **AI Copilot**: `AICopilotDrawer` (`frontend/src/features/ai-assistant/components/AICopilotDrawer.jsx`) — floating button + slide-over chat window.
- **Page-specific Modals**: Create/Edit/Detail modals on `LeadsPage`, `CampaignsPage`, `QuotationsPage`, `SalesOrdersPage`, `InvoicesPage`, `MaterialMasterPage`, `InventoryPage`, `BOMManagementPage`.

---

## 3. Application Workflow (Current)

### Overall App Navigation Flowchart
```mermaid
flowchart TD
    Start([App Launch]) --> AuthCheck{isAuthenticated?}
    AuthCheck -- No --> Login[/login: LoginPage/]
    Login -- Email/Password --> FirstLoginCheck{must_change_password?}
    Login -- SSO OIDC/SAML --> SSOCallback[/auth/sso/callback: SSOCallbackPage/]
    SSOCallback -- Success --> FirstLoginCheck
    FirstLoginCheck -- Yes --> FirstLogin[/first-login-password/]
    FirstLogin -- Updated --> Login
    FirstLoginCheck -- No --> Shell[DashboardLayout + Sidebar]
    AuthCheck -- Yes --> Shell

    Shell --> PermCheck{hasPermission?}
    PermCheck -- No --> Unauth[/unauthorized: AccessDeniedPage/]
    PermCheck -- Yes --> Routes
    Routes --> Dash[/ DashboardPage/]
    Routes --> Camp[/campaigns CampaignsPage/]
    Routes --> Leads[/leads LeadsPage/]
    Routes --> Quotes[/quotations QuotationsPage/]
    Routes --> SO[/sales-orders SalesOrdersPage/]
    Routes --> Inv[/invoices InvoicesPage/]
    Routes --> Mat[/materials MaterialMasterPage/]
    Routes --> Stock[/inventory InventoryPage/]
    Routes --> BOM[/bom BOMManagementPage/]
    Routes --> BOMDet[/bom/:id BOMDetailsPage/]
    Routes --> Config[/admin/config ConfigurationMasterPage/]
    Routes --> Sec[/security SecurityCenterPage/]
```

### Major User Journeys

1. **Authentication & Session Flow**
   - **Entry**: `/login` (`LoginPage.jsx`).
   - **Steps**: User enters email & password (or clicks OIDC/SAML SSO if enabled by `/auth/sso/providers`). On submit, `AuthProvider.login()` posts `application/x-www-form-urlencoded` to `/auth/login`, stores `auth_token` and `user` in `localStorage`.
   - **Decision**: If `user.must_change_password` is true, redirects to `/first-login-password`; otherwise navigates to `/`.
   - **Error/Loading**: Inline red error banner on 401 or network failure; button disabled with loading state during request.

2. **CRM Lead-to-Invoice Flow**
   - **Entry**: `/campaigns` -> `/leads` -> `/quotations` -> `/sales-orders` -> `/invoices`.
   - **Steps**:
     1. Create Campaign in `CampaignsPage` (or manage picklists).
     2. Create Lead in `LeadsPage` linked to Campaign; filter/sort/paginate; view/edit in Modal.
     3. Create Quotation in `QuotationsPage` linked to Lead/Campaign/BOM items; calculate subtotal/tax/discount; export PDF via `downloadElementAsPdf`.
     4. Convert/view Sales Orders in `SalesOrdersPage` and Invoices in `InvoicesPage` with detail modals and PDF export.
   - **States**: Empty table rows (`EmptyTableRow`), client-side pagination, confirmation dialogs (`confirmAction`), toast feedback (`showError`, `showMessage`).

3. **Manufacturing & BOM Flow**
   - **Entry**: `/materials` -> `/inventory` -> `/bom` -> `/bom/:id`.
   - **Steps**:
     1. `MaterialMasterPage`: Create/edit/archive/restore materials (RM, SF, FG) with characteristics.
     2. `InventoryPage`: View stock, filter low-stock, adjust stock via modal, create low-stock Purchase Orders, export CSV.
     3. `BOMManagementPage`: Create BOM for Finished Good, open full-screen BOM tree editor (`BOMTreeView`), add assemblies/components (`AddAssemblyModal`).
     4. `BOMDetailsPage`: Select variant, view/edit variant-isolated BOM tree, components, characteristics, and revision history.

### Data Flow & Background Processes
- **Data Flow**: `UI Component` -> `Local React State / Context (AuthProvider, BOMProvider)` -> `Axios instance (httpClient.js)` -> `FastAPI Backend (/api/v1/* or /api/*)` -> `State Update` -> `UI Re-render`.
- **Interceptors**: `httpClient.js` injects `Bearer <auth_token>` from `localStorage`, normalizes errors via `parseError()`, and redirects to `/login` on `401` if no token is stored.
- **Route Preloading**: `Sidebar.jsx` calls `preloadRoute(item.to)` on `onMouseEnter`, `onFocus`, and `onTouchStart`.
- **No Polling/WebSockets**: Data is fetched on mount (`useEffect`) and on explicit user refresh/mutation actions.

---

## 4. Layout Architecture (Current)

### Global Layout Shell
- **Component**: `DashboardLayout` (`frontend/src/app/layouts/DashboardLayout.jsx`)
- **Structure**: `flex h-dvh flex-col md:flex-row bg-canvas overflow-hidden`.
  - **Desktop navigation**: `Sidebar` is a light surface with a right hairline border; it is `w-64` expanded and `w-20` collapsed. Navigation is grouped into CRM, Manufacturing ERP, and Administration sections. Active items use an ink pill with an orange icon.
  - **Mobile navigation**: `MobileTopBar` is shown below the `md` breakpoint. Its menu button opens `MobileNav`, a left slide-over with the same permission-filtered navigation and logout action.
  - **Content**: the main area fills the remaining width and height, clips shell overflow, and gives route content `p-4 md:p-6`. `PageTransition` fades route content in.
- **Persistence**: `Sidebar` persists across all protected routes inside `DashboardLayout`.

### Screen Layouts & Responsive Behavior
- **CRM List Pages (`LeadsPage`, `CampaignsPage`, `QuotationsPage`, `SalesOrdersPage`, `InvoicesPage`)**:
  - Uses `PageRoot` (centered, max width 1600px, responsive page padding, vertical flex layout) -> `PageHeader` (stacks on narrow screens) -> optional `KpiStrip` (2 columns, 4 at `xl`) -> wrapping `FilterBar` -> independently scrolling `TableShell` -> responsive `Pagination`.
- **Dashboard (`DashboardPage`)**:
  - Scrollable page with header/actions, an ink-and-ember `HeroMetrics` panel, and responsive chart, table, and summary cards. Main content uses one column until `lg`, then a 2:1 content/sidebar grid.
- **Manufacturing (`MaterialMasterPage`, `InventoryPage`, `BOMManagementPage`, `BOMDetailsPage`)**:
  - Custom headers, `AccentStatCard` strips, filter bars, `EnterpriseGrid` tables, and full-screen/split-pane BOM tree views.
- **Admin (`ConfigurationMasterPage`, `SecurityCenterPage`)**:
  - `ConfigurationMasterPage` has a sticky top header with tabs for `Characteristics`, `Classes`, `Company Profile`, `Workspace`, and `Custom Fields`.
  - `SecurityCenterPage` has user/role/permission management panels with search, filters, and pagination.
- **Auth Pages (`LoginPage`, `SSOCallbackPage`, `FirstLoginPasswordChangePage`, `AccessDeniedPage`)**:
  - Login uses a centered, narrow white card on a warm orange-to-neutral canvas gradient. Form controls and primary actions are full-width and touch-friendly. Other auth pages use their own focused layouts.

---

## 5. Wireframes (Current, Whole Application)

### 5.1 Global Shell (`DashboardLayout` + `Sidebar`)
```text
+------------------------+----------------------------------------------+
| Light sidebar          | Canvas (p-4 / p-6)                           |
| BOPP ERP               |                                              |
| [Collapse]             |  [Active route content]                      |
| CRM                    |  Header, cards, charts, tables or editor     |
| Dashboard              |                                              |
| Campaigns              |                                              |
| Leads                  |                                              |
| ...                    |                                              |
| Manufacturing ERP      |                                              |
| Materials / Inventory  |                                              |
| Bill of Materials      |                                              |
| Administration         |                                              |
| Dynamic Config/Security|                                              |
| [Logout]               |                                              |
+------------------------+----------------------------------------------+

At < md: sticky BOPP ERP top bar; menu opens a left navigation drawer.
```
*Files*: `DashboardLayout.jsx`, `Sidebar.jsx`, `MobileTopBar.jsx`, `MobileNav.jsx`

### 5.2 Auth Screens (`LoginPage`, `SSOCallbackPage`, `FirstLoginPasswordChangePage`, `AccessDeniedPage`)
```text
+-------------------------------------------------------------------------+
|                            CRM Login                                    |
|                  Sign in to access your dashboard                       |
|  +-------------------------------------------------------------------+  |
|  | [Error Banner - if error]                                         |  |
|  | EMAIL:    [ admin@test.com                                      ] |  |
|  | PASSWORD: [ ••••••••                                      (Eye) ] |  |
|  | [ Sign In ]                                                       |  |
|  | [ SSO Buttons (OIDC / SAML) - if enabled ]                        |  |
|  +-------------------------------------------------------------------+  |
+-------------------------------------------------------------------------+
```
*Files*: `LoginPage.jsx`, `SSOCallbackPage.jsx`, `FirstLoginPasswordChangePage.jsx`, `AccessDeniedPage.jsx`

### 5.3 CRM List Pages (`LeadsPage`, `CampaignsPage`, `QuotationsPage`, `SalesOrdersPage`, `InvoicesPage`)
```text
+-------------------------------------------------------------------------+
| SECTION LABEL                                        [+ Primary Action] |
| Page Title / Subtitle                                                   |
+-------------------------------------------------------------------------+
| [ KPI Card 1 ]   [ KPI Card 2 ]   [ KPI Card 3 ]   [ KPI Card 4 ]       |
+-------------------------------------------------------------------------+
| [ Search Input... ]  [ Status v ]  [ Filter v ]  [ Sort v ]             |
+-------------------------------------------------------------------------+
| Col 1       | Col 2       | Col 3       | Status      | Actions         |
|-------------|-------------|-------------|-------------|-----------------|
| Row 1       | ...         | ...         | [Badge]     | [Eye][Edit][Del]|
| (EmptyTableRow when 0 results)                                          |
+-------------------------------------------------------------------------+
| Showing X-Y of Z                                      [<] [1] [2] [>]   |
+-------------------------------------------------------------------------+
```
*Files*: `PageShell.jsx`, `EnterpriseGrid.jsx`, `SimpleStatCard.jsx`, `Modal.jsx`

### 5.4 Dashboard (`DashboardPage`) & Home (`HomePage`)
```text
+-------------------------------------------------------------------------+
| Executive Dashboard                       [Refresh] [+ New]             |
+-------------------------------------------------------------------------+
| [ KPI 1 ]       [ KPI 2 ]       [ KPI 3 ]       [ KPI 4 ]               |
+-------------------------------------------------------------------------+
| [ Revenue / Pipeline Chart (col-span-2) ] | [ Recent Activity / Alerts ]|
| [ Recent Quotations Table               ] | [ Quick Actions / Leads    ]|
+-------------------------------------------------------------------------+
```
*Files*: `DashboardPage.jsx`, `HomePage.jsx`

### 5.5 Manufacturing (`MaterialMasterPage`, `InventoryPage`, `BOMManagementPage`, `BOMDetailsPage`)
```text
+-------------------------------------------------------------------------+
| [Icon] Material Master / Inventory / BOM           [+ Create / Export]  |
+-------------------------------------------------------------------------+
| [ AccentStatCard 1 ]  [ AccentStatCard 2 ]  [ AccentStatCard 3 ]        |
+-------------------------------------------------------------------------+
| [ Tabs: Stock | Transactions | Purchase Orders ] (InventoryPage)        |
| [ Search ]  [ Type Filter: ALL | RM | SF | FG ]                         |
+-------------------------------------------------------------------------+
| EnterpriseGrid Table / BOMTreeView (Full-screen or Variant-isolated)    |
+-------------------------------------------------------------------------+
```
*Files*: `MaterialMasterPage.jsx`, `InventoryPage.jsx`, `BOMManagementPage.jsx`, `BOMDetailsPage.jsx`

### 5.6 Admin (`ConfigurationMasterPage`, `SecurityCenterPage`)
```text
+-------------------------------------------------------------------------+
| Configuration Center [ Characteristics | Classes | Company | Workspace ]|
|                         [ Custom Fields ]                              |
+-------------------------------------------------------------------------+
| [ Active Tab Content: characteristics / profile / workspace / fields ] |
+-------------------------------------------------------------------------+
```
*Files*: `ConfigurationMasterPage.jsx`, `SecurityCenterPage.jsx`

### Clickable-Flow Map
- `Sidebar` NavLinks -> `/`, `/campaigns`, `/leads`, `/quotations`, `/sales-orders`, `/invoices`, `/materials`, `/inventory`, `/bom`, `/admin/config`, `/security`.
- `Sidebar` Logout -> `/login`.
- `QuotationsPage` "View BOM" -> `/bom?open=<id>`.
- `BOMManagementPage` row/view -> `/bom/:id` or full-screen `BOMTreeView`.
- `AccessDeniedPage` "Back to Dashboard" -> `/`.

---

## 6. Component Inventory

| Component | File Path | Purpose | Key Props | Scope / Used In |
| :--- | :--- | :--- | :--- | :--- |
| `DashboardLayout` | `frontend/src/app/layouts/DashboardLayout.jsx` | App shell with `Sidebar` + `<Outlet />` | None | Global protected layout |
| `Sidebar` | `frontend/src/app/layouts/Sidebar.jsx` | Collapsible navigation & logout | None | `DashboardLayout` |
| `PageRoot`, `PageHeader`, `KpiStrip`, `FilterBar`, `TableShell`, `Pagination`, `EmptyTableRow`, `PrimaryButton`, `SecondaryButton` | `frontend/src/shared/ui/layout/PageShell.jsx` | Consistent CRM list page layout primitives | `title`, `subtitle`, `actions`, `children`, `onClick` | Shared (`LeadsPage`, `CampaignsPage`, `QuotationsPage`, `SalesOrdersPage`, `InvoicesPage`) |
| `GridTableContainer`, `GridTableHeader`, `GridTableTh`, `GridTableTbody`, `GridTableTr`, `GridTableTd` | `frontend/src/shared/design/EnterpriseGrid.jsx` | Styled enterprise data table primitives | `children`, `className` | Shared across CRM & Manufacturing tables |
| `Modal` | `frontend/src/shared/ui/overlay/Modal.jsx` | Centered overlay dialog with backdrop & scroll lock | `isOpen`, `onClose`, `title`, `subtitle`, `size`, `actions` | Shared across all CRUD/detail modals |
| `Drawer` | `frontend/src/shared/ui/overlay/Drawer.jsx` | Slide-over panel (left/right/top/bottom) | `isOpen`, `onClose`, `title`, `position` | Shared overlay primitive |
| `StatusBadge` | `frontend/src/shared/ui/feedback/StatusBadge.jsx` | Color-coded status pill | `status` | Shared (`MaterialMasterPage`, `BOMDetailsPage`) |
| `ToastProvider` | `frontend/src/shared/ui/feedback/ToastProvider.jsx` | Global toast notification stack | `children` | Root (`main.jsx`) |
| `ConfirmDialogProvider` | `frontend/src/shared/ui/feedback/ConfirmDialogProvider.jsx` | Global confirmation modal | `children` | Root (`main.jsx`) |
| `RouteErrorBoundary` | `frontend/src/shared/ui/feedback/RouteErrorBoundary.jsx` | Catches route render errors | `children` | `AppRouter.jsx` |
| `WorkspaceSettingsPage` | `frontend/src/features/admin/configuration/pages/WorkspaceSettingsPage.jsx` | Workspace industry, currency, locale, time zone, and terminology settings | Workspace preferences | Configuration Center |
| `CustomFieldsManagerPage` | `frontend/src/features/admin/configuration/pages/CustomFieldsManagerPage.jsx` | Create, edit, archive, and order typed custom field definitions by record type | Entity type and field metadata | Configuration Center |
| `SimpleStatCard` | `frontend/src/shared/ui/cards/SimpleStatCard.jsx` | Compact KPI stat card | `label`, `value`, `icon`, `trend` | Shared (CRM list pages) |
| `AccentStatCard` | `frontend/src/shared/ui/cards/AccentStatCard.jsx` | Stat card with accent styling | `title`, `value`, `icon` | Shared (`MaterialMasterPage`, `BOMManagementPage`) |
| `GradientMetricCard` | `frontend/src/shared/ui/cards/GradientMetricCard.jsx` | Gradient metric card | `title`, `value` | Shared UI card |
| `DynamicConfigurator` | `frontend/src/shared/ui/forms/DynamicConfigurator.jsx` | Dynamic characteristic form fields | Config/schema props | Shared form component |
| `AICopilotDrawer` | `frontend/src/features/ai-assistant/components/AICopilotDrawer.jsx` | Floating AI assistant button & chat window | None | Feature-specific |
| `PasswordStrengthMeter` | `frontend/src/features/auth/components/PasswordStrengthMeter.jsx` | Visual password policy strength indicator | `password`, `email` | `FirstLoginPasswordChangePage`, `SecurityCenterPage` |
| `BOMEditor`, `BOMTreeView`, `BOMTreeRenderer`, `AddAssemblyModal`, `BOMRevisionHistoryEnhanced`, `CharacteristicsSelector`, `CharacteristicsDisplay`, `BOMComponentTypeSelector` | `frontend/src/features/manufacturing/bom/components/*` | BOM tree editing, assembly/component modals, revision history, characteristics | `bomId`, `bomTree`, `onClose`, etc. | Feature-specific (`BOMManagementPage`, `BOMDetailsPage`) |

---

## 7. Current Design System

### Colors & CSS Variables (`frontend/src/index.css`)
- **Direction**: warm neutral canvas, near-black ink for text and primary actions, and ember orange for emphasis and focus. The light theme is the default; there is no dark-mode switch.
- **Canvas and surfaces**: `--color-canvas: #f2f2f0`, `--color-surface: #ffffff`, `--color-sunken: #ececeb`, `--color-line: #e2e2e0`.
- **Ink**: `--color-ink: #171719`, `--color-ink-secondary: #38383e`, `--color-ink-muted: #5f5f66`, `--color-control: #86868e`.
- **Accent**: `--color-accent: #ff6a00`, `--color-accent-strong: #b84a00`, `--color-accent-soft: #fff1e6`. Primary actions use ink; orange marks focus, selected icon emphasis, and the dashboard hero.
- **Status**: success `#047857`, warning `#805b00`, danger `#b4123c`, info `#2f5597`, each with a pale matching background token. Dashboard pipeline stages have separate tokens: new `#86868e`, contacted `#5f82c9`, qualified `#27272b`, negotiation `#d45800`, won `#0f8a5f`, lost `#c8102e`.
- **Legacy utility mapping**: Tailwind `slate-*` utilities map to the warm neutral scale and `indigo-*` utilities map to ink neutrals. New shared UI should use semantic tokens (`bg-canvas`, `text-ink`, `border-line`, `bg-accent`) directly.
- **Workspace defaults**: Currency and locale preferences drive shared currency, number, and date formatters. Workspace terminology keys can override CRM list headings; supported CRM heading keys include `leads`, `campaigns`, `quotations`, `salesOrders`, and `invoices`.
- **Custom fields**: Definitions are scoped to a configurable record type and support text, number, date, boolean, single-choice, and multiple-choice values. Leads, quotations, and campaigns support custom fields in their create/edit flows. Sales orders and invoices expose saved custom fields in their detail views with inline editing. The shared editor handles input and read-only rendering.
- **CRM options**: Campaign owners and types, lead sources and stages, and activity types are managed in the CRM Fields configuration screen. Starter configurations add suggested options without replacing current values; each option can be renamed, reordered, deactivated, or deleted when no records use it.
- **CRM workflows**: Lead pipelines support configurable stages, order, required fields, and allowed transitions. Stage rules can create assigned activities with reminders. Lead, campaign, quotation, sales order, and invoice detail views use a shared activity timeline.
- **Navigation and views**: Workspace search opens from the Search button or Ctrl/Command+K and only returns records the current user can read. Lead, campaign, quotation, sales order, and invoice lists support browser-local saved filters and sort orders. Dashboard users can hide or restore individual widgets.

### Typography
- `@fontsource-variable/onest` supplies the `Onest Variable` font. Both `--font-sans` and `--font-display` use Onest first, followed by system sans-serif fallbacks.
- Semantic type sizes: micro `11px`, label `12px`, body `14px`, section `16px`, title `22px`, KPI `26px`, display `28px`, hero `48px` (with the line heights defined in `@theme`).
- Body and table copy are compact. Headings use the same sans family with tight/neutral tracking and mostly semibold weight.

### Spacing, Radius, Shadows & Breakpoints
- **Radius tokens**: chip `6px`, control `10px`, card `16px`, overlay `20px`; shared list actions are full pills.
- **Shadows**: raised `0 1px 2px rgb(23 23 25 / 0.05)`, float `0 8px 24px rgb(23 23 25 / 0.10)`, overlay `0 24px 56px rgb(23 23 25 / 0.22)`.
- **Breakpoints**: Tailwind `sm`, `md`, `lg`, `xl`; navigation switches at `md`, and major dashboard grids expand at `lg`.
- **Controls**: shared list controls are 36px high and grow to 44px for coarse pointers; touch navigation and overlay close buttons use 44px targets.
- **Icons**: Lucide React, typically 16–20px in controls and navigation.
- **Surfaces**: white cards and tables sit on the warm neutral canvas with fine borders; the desktop sidebar is also a light surface.

### Animations & Transitions (`frontend/src/index.css`)
- Shared motion variants live in `frontend/src/shared/motion/motion.js`: route fade (`200ms`), modal scale/fade, drawer spring, and toast/tree transitions. Buttons transition color/background/border/opacity and use a short active press scale.
- CSS includes staggered row entrance (`200ms`), shimmer, and the login error shake (`400ms`). Loading skeletons use pulse styling.
- `prefers-reduced-motion: reduce` reduces animation and transition duration to `1ms`.

---

## 8. DO-NOT-TOUCH Zone

- **Routing & Guards**: `frontend/src/app/router/AppRouter.jsx` (`ProtectedRoute`, `requiredPermission`, `must_change_password` redirects, route paths).
- **Auth & Session**: `frontend/src/features/auth/state/AuthProvider.jsx` (`AUTH_TOKEN_KEY = 'auth_token'`, `AUTH_USER_KEY = 'user'`, `login`, `startOidcLogin`, `startSamlLogin`, `exchangeOidcCode`, `consumeSamlCallback`, `changeFirstLoginPassword`, `hasPermission`).
- **HTTP Client**: `frontend/src/shared/api/httpClient.js` (baseURL routing for `/api/*` vs `/api/v1/*`, `Authorization` header injection, `401` redirect, `parseError` normalization).
- **State Providers & Hooks**: `BOMProvider.jsx`, `useBOMTree.js`, `useMaterials.js`.
- **API Modules**: `aiApi.js`, `bomApi.js`, `inventoryApi.js`, `materialApi.js`.
- **Global Event Bus**: `TOAST_EVENT_NAME = "app:toast"` (`ToastProvider.jsx`), `CONFIRM_EVENT_NAME = "app:confirm"` (`ConfirmDialogProvider.jsx`).
- **Form Field Names & IDs**: All `formData` / `form` state keys and `id="email"`, `id="password"` in `LoginPage.jsx` and CRUD modals.

---

## 9. Accessibility Features Present

- `LoginPage.jsx`: `<label htmlFor="email">` and `<label htmlFor="password">` associated with inputs; `required` and `autoFocus` on email.
- Login password visibility control has a state-dependent accessible label (`Show password` / `Hide password`).
- `ToastProvider.jsx`: `role={toast.type === "error" ? "alert" : "status"}` on toast items; `aria-label="Dismiss notification"` on close button.
- `Sidebar.jsx`: collapsed links expose `title` and `aria-label`; route preloading is triggered on hover, focus, and touch.
- `MobileTopBar.jsx` and `MobileNav.jsx`: menu button exposes expanded state; navigation drawer has dialog semantics and closes after route navigation.
- `Modal.jsx`, `Drawer.jsx`, and `MobileNav.jsx`: dialog semantics, focus placement/trapping, Escape close, focus return, and body scroll lock are handled by `useOverlayA11y` and overlay components.
- Global `:focus-visible` uses a visible ember outline; `.on-dark` switches it to the brighter accent.
- `AICopilotDrawer.jsx`: icon-only open/clear controls have descriptive `title` attributes.

---

## 10. Current UI Notes

- The shell is responsive: desktop uses a collapsible light sidebar; narrow layouts use a top bar and modal navigation drawer.
- CRM list pages share `PageShell` primitives. Manufacturing and administration pages retain feature-specific layouts, so table density and card arrangements can vary between areas.
- The design tokens remap legacy `slate-*` and `indigo-*` utilities. Prefer semantic tokens for new components so ink, canvas, accent, and status roles remain explicit.
- `index.css` still defines legacy `.btn-primary`, `.btn-secondary`, `.input-field`, `.card-premium`, and `.app-card` helpers. The current CRM list primitives define their own ink, pill-shaped actions in `PageShell.jsx`; check actual consumers before choosing a helper.
- Dashboard uses an ember gradient hero panel; the rest of the application favors neutral surfaces, thin borders, restrained shadows, and colored status treatments.
