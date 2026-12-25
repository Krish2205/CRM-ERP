# UI & UX Architecture Documentation (`ui-style.md`)

> **Scope**: Factual documentation of the current UI, layout, workflows, components, design system, and technical boundaries of the BOPP ERP / Manufacturing CRM application. Evaluation and improvement opportunities are isolated exclusively in **Section 10**.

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
        │   ├── admin/configuration/pages/  # ConfigurationMasterPage & 4 manager pages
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
| `/admin/config` | `ConfigurationMasterPage` | `frontend/src/features/admin/configuration/pages/ConfigurationMasterPage.jsx` | Protected | `config:read` | Tabbed admin center: Characteristics, Classes, Company Profile |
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
- **Structure**: `flex h-screen bg-slate-50 overflow-hidden`
  - **Left**: `Sidebar` (`w-64` expanded, `w-20` collapsed, `bg-slate-900 text-white min-h-screen border-r border-slate-800`).
  - **Right**: `<main className="flex-1 overflow-hidden flex flex-col">` with inner `<div className="flex-1 p-4 md:p-6 flex flex-col min-h-0"><Outlet /></div>`.
- **Persistence**: `Sidebar` persists across all protected routes inside `DashboardLayout`.

### Screen Layouts & Responsive Behavior
- **CRM List Pages (`LeadsPage`, `CampaignsPage`, `QuotationsPage`, `SalesOrdersPage`, `InvoicesPage`)**:
  - Uses `PageRoot` (`max-w-[1600px] mx-auto px-6 pt-6 pb-4 flex flex-col h-full min-h-0 gap-5`) -> `PageHeader` (stacks `flex-col sm:flex-row`) -> `KpiStrip` (`grid-cols-2 xl:grid-cols-4 gap-4`) -> `FilterBar` (`flex-wrap`) -> `TableShell` (independent scroll) -> `Pagination`.
- **Dashboard (`DashboardPage`)**:
  - Header + 4-column KPI strip + 3-column main grid (`col-span-2` left charts/tables, `col-span-1` right panels).
- **Manufacturing (`MaterialMasterPage`, `InventoryPage`, `BOMManagementPage`, `BOMDetailsPage`)**:
  - Custom headers, `AccentStatCard` strips, filter bars, `EnterpriseGrid` tables, and full-screen/split-pane BOM tree views.
- **Admin (`ConfigurationMasterPage`, `SecurityCenterPage`)**:
  - `ConfigurationMasterPage` has a sticky top header with 3-tab switcher (`Characteristics`, `Classes`, `Company Profile`).
  - `SecurityCenterPage` has user/role/permission management panels with search, filters, and pagination.
- **Auth Pages (`LoginPage`, `SSOCallbackPage`, `FirstLoginPasswordChangePage`, `AccessDeniedPage`)**:
  - Centered single-card layout on `bg-slate-100` (`min-h-screen flex items-center justify-center px-4`).

---

## 5. Wireframes (Current, Whole Application)

### 5.1 Global Shell (`DashboardLayout` + `Sidebar`)
```text
+------------------+-------------------------------------------------------+
| BOPP ERP         | <main> (p-4 md:p-6, bg-slate-50, flex-1)              |
| Manufacturing CRM|                                                       |
| [Collapse <]     |   [ <Outlet /> — Active Page Content ]                |
|------------------|                                                       |
| Dashboard        |                                                       |
| Campaigns        |                                                       |
| Leads            |                                                       |
| Quotations       |                                                       |
| Sales Orders     |                                                       |
| Invoices         |                                                       |
| -- MFG ERP --    |                                                       |
| Materials        |                                                       |
| Inventory        |                                                       |
| Bill of Materials|                                                       |
| -- ADMIN --      |                                                       |
| Dynamic Config   |                                                       |
| Security         |                                                       |
|------------------|                                                       |
| [Logout]         |                                                       |
+------------------+-------------------------------------------------------+
```
*Files*: `frontend/src/app/layouts/DashboardLayout.jsx`, `frontend/src/app/layouts/Sidebar.jsx`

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
| Dynamic Configuration Center   [ Characteristics | Classes | Company ]  |
+-------------------------------------------------------------------------+
| [ Active Tab Content: CharacteristicsManager / ClassManager / Profile ] |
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
- `--color-primary`: `#2563eb` (Blue 600) — note: `PageShell.jsx` and `Sidebar.jsx` predominantly use Tailwind `indigo-600` (`#4f46e5`) and `slate-900` (`#0f172a`).
- `--color-primary-dark`: `#1d4ed8`
- `--color-text`: `#0f172a`
- `--color-muted`: `#64748b`
- `--color-bg`: `#f8fafc`
- `--color-surface`: `#ffffff`
- **Pipeline Colors (`DashboardPage.jsx`)**: `New: #6366f1`, `Contacted: #8b5cf6`, `Qualified: #a78bfa`, `Negotiation: #f59e0b`, `Won: #10b981`, `Lost: #f43f5e`.

### Typography
- `--font-sans` & `--font-display`: `Inter, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`
- Headings: `text-xl` / `text-2xl` / `text-3xl`, `font-semibold` / `font-bold` / `font-extrabold`.
- Body/Table: `text-sm` (`14px`) and `text-xs` (`12px`).

### Spacing, Radius, Shadows & Breakpoints
- **Border Radius**: `--radius-md: 8px` (`rounded-lg`), `rounded-md` (6px), `rounded-xl` (12px), `rounded-2xl` (16px).
- **Shadows**: `--shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05)`, `--shadow-md: 0 8px 20px rgba(15, 23, 42, 0.08)`, plus Tailwind `shadow-lg`, `shadow-2xl`.
- **Breakpoints**: Standard Tailwind v4 (`sm`, `md`, `lg`, `xl`).
- **Icons**: `lucide-react` (`14px`–`22px`).
- **Dark/Light Mode**: Light mode only (`bg-slate-50` / `bg-white`), with a dark `Sidebar` (`bg-slate-900`).

### Animations & Transitions (`frontend/src/index.css`)
- `button`: `transition-colors duration-150`
- `Sidebar`: `transition-all duration-300` (collapse width)
- `Drawer`: `transition-transform duration-300`
- `Modal` backdrop: `transition-opacity duration-200`
- `@keyframes shake` (`.animate-shake`, `0.4s ease-in-out`)
- `@keyframes fadeIn` (`160ms ease-out` used in `ToastProvider.jsx`)
- `DashboardSkeleton`: `animate-pulse`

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
- `ToastProvider.jsx`: `role={toast.type === "error" ? "alert" : "status"}` on toast items; `aria-label="Dismiss notification"` on close button.
- `Sidebar.jsx`: `title={collapsed ? item.label : ''}` on `NavLink` items; `onFocus={() => preloadRoute(item.to)}`.
- `AICopilotDrawer.jsx`: `title="Open AI Copilot"` and `title="Clear chat"` on icon buttons.
- `Modal.jsx` & `Drawer.jsx`: Lock `document.body.style.overflow = 'hidden'` when open.

---

## 10. UI Problems and Opportunities

| Screen/Component | File Path | Problem | Impact | Opportunity |
| :--- | :--- | :--- | :--- | :--- |
| Global Design System | `frontend/src/index.css` vs `PageShell.jsx` & `Sidebar.jsx` | `--color-primary` is `#2563eb` (blue-600) while `PageShell` and `Sidebar` use `indigo-600` (`#4f46e5`). | Inconsistent brand accent between `.btn-primary` and `PrimaryButton`. | Unify primary brand token to one color palette across CSS variables and Tailwind classes. |
| `Sidebar` | `frontend/src/app/layouts/Sidebar.jsx` | No mobile drawer/hamburger toggle; fixed `w-20`/`w-64` sidebar stays visible on small screens. | Squeezes main content area on narrow/mobile viewports. | Add a responsive mobile drawer/sheet for `< md` viewports. |
| `Modal` & `Drawer` | `frontend/src/shared/ui/overlay/Modal.jsx`, `Drawer.jsx` | Missing `Escape` key handler, focus trap, and `aria-modal="true"` / `role="dialog"`. | Keyboard and screen-reader users can tab behind open modals. | Add `role="dialog"`, `aria-modal="true"`, `Escape` close, and focus management. |
| `LeadsPage`, `CampaignsPage`, `QuotationsPage` | `frontend/src/features/crm/*/pages/*.jsx` | Very large monolithic page files (1,000–3,000+ lines) with inline modal/table markup. | Hard to maintain visual consistency across modals and tables. | Extract modal forms and detail views into dedicated presentational components. |
| `DashboardPage` | `frontend/src/features/crm/dashboard/pages/DashboardPage.jsx` | `DashboardSkeleton` uses `grid-cols-4` and `grid-cols-3` without responsive breakpoints. | Skeleton layout overflows or crushes on smaller screens. | Match skeleton grid classes (`grid-cols-2 xl:grid-cols-4`, `grid-cols-1 lg:grid-cols-3`) to the loaded layout. |
| `InventoryPage` & `BOMManagementPage` | `frontend/src/features/manufacturing/inventory/pages/InventoryPage.jsx`, `BOMManagementPage.jsx` | Loading/empty/error states vary between spinner-only, plain text, and `EmptyTableRow`. | Inconsistent user feedback during async operations. | Standardize skeleton loaders, empty-state illustrations/actions, and inline error banners. |
| `LoginPage` | `frontend/src/features/auth/pages/LoginPage.jsx` | Password visibility toggle button lacks an `aria-label`. | Screen readers announce an unlabeled button. | Add `aria-label={showPwd ? "Hide password" : "Show password"}`. |
