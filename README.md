<div align="center">

# 🏭 CRM & ERP Manufacturing Desktop Application

**An all-in-one desktop suite for Customer Relationship Management (CRM) and Manufacturing Resource Planning (ERP / BOM).**

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TailwindCSS](https://img.shields.io/badge/Styling-TailwindCSS%20v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Electron](https://img.shields.io/badge/Desktop-Electron-47848F?style=for-the-badge&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![SQLite](https://img.shields.io/badge/Database-SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)

### 🌐 [Live Web App](https://krish2205.github.io/CRM-ERP/) · [API Docs](https://crm-erp-backend-6qd9.onrender.com/docs)

</div>

---

## ✨ Key Features

- **CRM Pipeline:** Manage campaigns, leads, quotations, sales orders, and invoices in one unified workflow.
- **Manufacturing & BOM Engine:** Multi-level Bills of Materials (BOM), dynamic configurator, variants, versioning, characteristics, and automated costing.
- **Role-Based Access Control (RBAC):** Secure JWT authentication with granular user and permission management.
- **PDF & Document Generation:** Built-in ReportLab PDF export for quotations, invoices, and reports.
- **Native Desktop Experience:** Packaged with Electron—automatically manages the local FastAPI backend and SQLite database with zero manual server setup.

### BOM Structure Editor

Open **Bill of Materials**, select a BOM and use the structure panel to work with assemblies and components.

- Expand individual branches or use **Expand all** and **Collapse all**.
- Search names, material codes and characteristics. Matching text is highlighted and matching branches expand automatically.
- Edit a quantity directly in its row, then save or cancel the change.
- Use the action menu to add a child, edit an item or delete it. The full edit form opens in a side drawer.
- Read direct item counts on assembly rows. Quantity units and cost columns appear when the corresponding data is available.
- Review notices identify missing or nonpositive quantities and unspecified required characteristic values.

### Interface and Themes

The workspace uses shared table, card and form styling with Light, Dark and System theme options in the top navigation. Theme preferences are saved locally per user. Tables use consistent row spacing, and wide content can scroll within its container.

---

## 📁 Project Structure

```text
CRM/
├── frontend/               # React + Vite + TailwindCSS v4 SPA
│   ├── src/
│   │   ├── app/            # Layouts & routing
│   │   ├── features/       # Feature modules (admin, auth, crm, manufacturing)
│   │   └── shared/         # Shared API client, UI components & utilities
│   └── .env.example        # Frontend environment template
├── backend/                # FastAPI REST API + SQLAlchemy + Alembic
│   ├── app/                # Core application, endpoints, models & services
│   ├── alembic/            # Database migrations
│   ├── scripts/            # Seed, migration & utility scripts
│   ├── tests/              # Backend test suite
│   └── .env.example        # Backend environment template
├── electron/               # Electron desktop wrapper & builder config
├── customer-delivery/      # Packaged Windows installer (.exe) & install guide
└── README.md               # Project documentation
```

---

## 🚀 Quick Start

### 1. Environment Setup
Copy the example environment files and update values as needed:
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### 2. Backend (FastAPI)
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python run_server.py
```

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

### 4. Desktop App (Electron)
```bash
cd electron
npm install
npm start
```

---

## 🏗️ System Architecture

The application is structured as a three-tier hybrid desktop architecture:

1. **Frontend (React SPA):** A rich single-page application built using Vite, TailwindCSS (v4), Framer Motion, and React Router Dom 7. It communicates with the local FastAPI backend via RESTful APIs.
2. **Backend (FastAPI REST Server):** A Python-based server implementing business logic, database queries using SQLAlchemy 2.0, migrations via Alembic, validation through Pydantic, and PDF generation with ReportLab.
3. **Desktop Shell (Electron):** A desktop container wrapping the frontend SPA and automatically spawning/managing the lifecycle of the FastAPI backend process (via Python in development, or a compiled executable in production).

### 🖥️ High-Level System Architecture Diagram

```mermaid
graph TB
    subgraph Client [Desktop Shell - Electron Application]
        direction TB
        E_Main[Electron Main Process] <-->|IPC / Lifecycle Management| E_Win[Electron BrowserWindow]
        subgraph Frontend_App [Frontend - React SPA]
            UI[React UI Components] <--> Routes[React Router Dom]
            UI <--> Features[Feature Modules: CRM, ERP, Admin, Auth]
            Features --> Axios[Axios HTTP Client]
        end
        E_Win --- C[React Frontend SPA]
    end

    subgraph Server [Backend REST API - FastAPI Server]
        direction TB
        Main[FastAPI Server Entry: main.py]
        Auth[JWT / RBAC Security Middleware] --> Main
        subgraph Routes_API [API V1 Router Structure]
            Auth_R[Auth Router]
            CRM_R[CRM Routers: campaigns, leads, quotations, invoices, sales orders]
            ERP_R[ERP Routers: materials, boms, characteristics, costing]
        end
        Main --> Routes_API
        Routes_API --> Services[Business Services / Resolution Engine]
        Services --> Models[SQLAlchemy ORM Models]
    end

    subgraph Data [Data Tier]
        DB[(SQLite Database: bopp_erp.db)]
        FS[User Filesystem: ~/Desktop/crm-desktop/uploads]
    end

    Axios <-->|HTTP REST / JSON / Multipart| Main
    Models <-->|SQL Queries / Schema| DB
    Services <-->|Read / Write PDFs & Logos| FS
```

---

## 🔄 Data Flow Diagrams (DFD)

### 1. User Authentication Flow
```mermaid
sequenceDiagram
    autonumber
    actor User as User / Administrator
    participant FE as React Frontend (Axios)
    participant BE as FastAPI Auth Endpoint
    participant DB as SQLite Database
    
    User->>FE: Inputs Email & Password
    FE->>BE: POST /login (Credentials JSON)
    BE->>DB: Query User record by Email
    DB-->>BE: User Record (password hash, active status, role)
    BE->>BE: Verify Password Hash (bcrypt)
    alt Credentials Invalid
        BE-->>FE: Return HTTP 401 Unauthorized
        FE-->>User: Show Authentication Error
    else Credentials Valid
        BE->>BE: Generate JWT Access Token (claims: sub, exp, role)
        BE-->>FE: Return HTTP 200 OK (JWT Access Token & User details)
        FE->>FE: Save JWT to Client State / Local Session
        FE->>BE: GET /api/v1/auth/me (Headers: Bearer Token)
        BE-->>FE: Return Detailed User & Permission list
        FE->>User: Redirect to Dashboard Summary
    end
```

### 2. CRM Business Workflow (Campaign to Invoice Conversion)
```mermaid
graph LR
    subgraph Phase_1 [Lead Acquisition]
        C[Campaign Creation] -->|Tracks Budget & Status| L[Lead Generation]
        L -->|Follow-ups & Activities| Q_Start[Qualify Lead]
    end

    subgraph Phase_2 [Sales Engineering]
        Q_Start -->|Convert Lead| Q[Quotation Draft]
        BOM[Select & Configure BOM] -.->|Resolve Components| Q
        Q -->|Generate PDF Report| Q_Send[Send to Client]
        Q_Send -->|Negotiation / Version Revisions| Q_Ver[Version History & Revert]
    end

    subgraph Phase_3 [Fulfillment & Billing]
        Q_Send -->|Accept Quotation| SO[Convert to Sales Order]
        SO -->|Process Fulfillment| INV[Convert to Invoice]
        INV -->|Make Payment| PAID[Invoice Marked Paid]
    end

    classDef phase fill:#f9f,stroke:#333,stroke-width:2px;
```

### 3. ERP Bill of Materials (BOM) Component Resolution Flow
```mermaid
sequenceDiagram
    autonumber
    actor User as Sales / Production Engineer
    participant FE as React UI (BOM Selector)
    participant BE as FastAPI (/api/boms/resolve-components)
    participant Engine as BOM Resolution Engine
    participant DB as SQLite Database

    User->>FE: Select Configurable BOM (Super BOM)
    FE->>BE: GET /api/boms/{bom_id}/class-characteristics
    BE->>DB: Fetch characteristics & available options for BOM
    DB-->>BE: GlobalCharacteristic configuration schemas
    BE-->>FE: Display configuration options as dropdowns / radio selections
    User->>FE: Select specific options (e.g., Color=Blue, Size=Large)
    FE->>BE: POST /api/boms/resolve-components (BOM ID & selected options)
    BE->>Engine: Run resolution logic
    Engine->>DB: Fetch SuperBOMComponent list & conditional logic rules
    DB-->>Engine: Component mapping rules & conditions
    Engine->>Engine: Evaluate selected characteristic values against rule conditions
    Engine->>DB: Fetch associated Material costs & specs
    DB-->>Engine: Materials metadata
    Engine-->>BE: Calculated resolved component list with customized total BOM cost
    BE-->>FE: Return resolved components & pricing details
    FE->>User: Display final configured BOM and estimated cost summary
```

### 4. BOM Architecture & Hierarchy Model
```mermaid
classDiagram
    class BOMHeader {
        +int id
        +string name
        +string description
        +string code
        +string type [smp_ | hdr_ | sup_]
        +string revision
        +bool is_deleted
    }
    class BOMSimple {
        +int id
        +int parent_bom_id
        +int child_material_id
        +float quantity
    }
    class SuperBOM {
        +int id
        +int bom_header_id
        +string rules_json
    }
    class SuperBOMComponent {
        +int id
        +int super_bom_id
        +int material_id
        +string condition_expression
        +float base_quantity
    }
    class Material {
        +int id
        +string material_code
        +string name
        +string uom
        +float base_cost
        +string material_type [Raw | Finished | Assembly]
        +bool is_active
    }
    class GlobalCharacteristic {
        +int id
        +string name
        +string option_type
        +string allowed_values_csv
    }

    BOMHeader "1" -- "*" BOMSimple : Parent of
    BOMSimple "*" -- "1" Material : Resolves to child
    BOMHeader "1" -- "1" SuperBOM : Configured as
    SuperBOM "1" -- "*" SuperBOMComponent : Contains
    SuperBOMComponent "*" -- "1" Material : Resolves to Component
    Material "*" -- "*" GlobalCharacteristic : Configured by
```

### 5. CRM and ERP Module Integration Connection Diagram
```mermaid
graph TD
    subgraph CRM_Module [CRM Business Module]
        L[CRMLead] -->|Converts To| Q[CRMQuotation]
        Q -->|Has Multiple| QI[CRMQuotationItem]
        Q -->|Generates| SO[CRMSalesOrder]
        SO -->|Has Line Items| SOI[CRMSalesOrderItem]
        SO -->|Billed Via| INV[CRMInvoice]
    end

    subgraph ERP_Module [ERP Manufacturing Module]
        M[Material] -->|Cost & Base Price| QI
        M -->|Required Inventory| SOI
        
        BOM[BOMHeader] -->|Defines Assembly Struct| QI
        BOM -->|Simple, Hierarchical, or Super| Res[BOM Resolution Engine]
        
        Char[GlobalCharacteristic] -->|Applied Configuration| QI
        Res -->|Evaluates Options| QI
    end

    %% Cross Module Interactions
    QI -->|Configured Options & Resolved Materials| M
    QI -->|References| BOM
    QI -->|References| Char
    SOI -->|References| M
    SOI -->|References| BOM

    style CRM_Module fill:#e6f2ff,stroke:#0066cc,stroke-width:2px
    style ERP_Module fill:#ffe6e6,stroke:#cc0000,stroke-width:2px
```

### 6. Sales Flow & Status State Transition Diagram
```mermaid
stateDiagram-v2
    [*] --> Lead_New
    
    state CRM_Leads {
        Lead_New --> Lead_Contacted : Log Follow-up
        Lead_Contacted --> Lead_Qualified : Estimate Value / Match Campaign
        Lead_Contacted --> Lead_Lost : Mark Closed
        Lead_Qualified --> Lead_Lost : Mark Closed
    }

    state CRM_Quotations {
        Lead_Qualified --> Quote_Draft : Create Quotation
        Quote_Draft --> Quote_Sent : Send to Customer / PDF Generated
        Quote_Sent --> Quote_Draft : Modify / Create New Version
        Quote_Sent --> Quote_Declined : Customer Rejects
        Quote_Declined --> Quote_Draft : Revise / Restore Version
        Quote_Sent --> Quote_Accepted : Customer Approves
    }

    state Fulfillment_Billing {
        Quote_Accepted --> SalesOrder_Pending : Convert to Sales Order
        SalesOrder_Pending --> SalesOrder_Processing : Assign Work Order
        SalesOrder_Processing --> SalesOrder_Completed : Assembly Finished
        
        Quote_Accepted --> Invoice_Unpaid : Convert to Invoice (Direct)
        SalesOrder_Completed --> Invoice_Unpaid : Convert to Invoice (Order Fulfillment)
        
        Invoice_Unpaid --> Invoice_Paid : Payment Confirmed
        Invoice_Unpaid --> Invoice_Cancelled : Void Invoice
    }
    
    Invoice_Paid --> [*]
    Invoice_Cancelled --> [*]
    Lead_Lost --> [*]
```

---


## 🚀 Core Functional Modules

### 1. CRM Suite
*   **Dashboard & Analytics:** A central visual hub featuring quotation status statistics, sales order metrics, lead tracking status, and summary charts built using Recharts.
*   **Campaign Management:** Plan, launch, and monitor marketing campaigns. Tracks execution status, dates, and budgets.
*   **Lead Tracking & Follow-ups:** Create, qualify, and manage business leads. Log interaction history with follow-up tasks, reminders, and deadline scheduling.
*   **Quotation System:** Generate, update, and version-control complex customer quotations. Supports multiple revisions (versions), soft-delete (with restore capabilities), and automatic PDF compilation.
*   **Sales Orders:** Easily convert approved quotations into official sales orders.
*   **Invoice Conversion:** Process accepted quotations or sales orders into final invoices. Features validation safeguards to prevent unauthorized modifications or deletions of linked items.
*   **Company Profile Manager:** Allows editing company profile fields (e.g., name, address, contact, tax details) and uploading a custom logo image file used in PDF reports.

### 2. ERP & Manufacturing (BOM)
*   **Structured Material Registry:** Tracks base raw materials, unit of measure (UOM) definitions, base costs, scrap configs, and class characteristics.
*   **Multi-Type Bill of Materials (BOM) Engine:**
    *   **Simple (`smp_`):** Standard single-level BOMs mapping directly to fixed components.
    *   **Hierarchical (`hdr_`):** Nested component hierarchies containing multi-layered assemblies.
    *   **Super (`sup_`):** Highly configurable master lists with dynamic component resolution rules based on specific variant characteristics.
*   **Dynamic Component Resolution:** Evaluates characteristic selections against conditional rules to resolve a custom BOM tailored to specific order options.
*   **Visibility Safeguards:** Archiving or deleting a BOM automatically filters it out from the active quotation builder choices, preventing stale or invalid configurations from being quoted.

---

## 📁 Repository Directory Structure

```text
CRM/
├── backend/                        # FastAPI Application
│   ├── app/                        # Main backend source code
│   │   ├── api/                    # API endpoints and routers
│   │   │   └── v1/
│   │   │       └── endpoints/      # Module-specific routers (auth, bom, characteristics, materials, etc.)
│   │   ├── core/                   # Configuration, security, and RBAC rules
│   │   ├── db/                     # DB connection sessions, base class, and registries
│   │   ├── models/                 # SQLAlchemy ORM models (CRM & ERP)
│   │   ├── schemas/                # Pydantic validation schemas
│   │   │   └── crm.py / erp.py     # Request/response model shapes
│   │   └── services/               # Core business logic services
│   ├── alembic/                    # Database migration scripts & history
│   ├── tests/                      # Python unit tests (e.g. error handling, core paths)
│   ├── seed_bopp_demo.py           # Primary seeding script for CRM & ERP demo data
│   ├── populate_elite_super_bom.py # Seed utility for advanced Super BOM configuration
│   ├── requirements.txt            # Python backend dependencies
│   └── main.py                     # Entry point for development server and CRM endpoints
├── frontend/                       # React SPA (Vite + TailwindCSS)
│   ├── src/
│   │   ├── app/                    # Router configuration & state entry
│   │   ├── features/               # Modular features (admin, auth, crm, manufacturing)
│   │   │   ├── admin/              # Global configs and profile managers
│   │   │   ├── auth/               # Sign-in sheets, guards, token state
│   │   │   ├── crm/                # Campaigns, leads, quotations, invoices, sales orders, dashboards
│   │   │   └── manufacturing/      # Materials lists, BOM selectors, characteristics
│   │   └── shared/                 # Reusable layout shells, grids, buttons, and hooks
│   └── package.json                # Frontend packages & scripts
├── electron/                       # Electron Desktop wrapper
│   ├── main.js                     # Electron main process file
│   ├── installer.nsh               # NSIS custom installer builder script
│   └── package.json                # Electron configurations and build parameters
└── package.json                    # Root workspace package for concurrent runner scripts
```

---

## 💾 Database Schema & Models

Below is a summary of the core database tables mapped via SQLAlchemy in `backend/app/models/`:

### User & Authentication
*   **`User` (ERP User) & `CRMUser`**: Tracks name, email, password hashes, status, and system roles (e.g., admin, manager, sales representative).

### CRM Suite
*   **`CRMCampaign`**: Fields for name, description, start/end dates, budget, actual cost, status, and deletion flags.
*   **`CRMLead`**: Fields for title, contact name, email, phone, company, status (New, Contacted, Qualified, Lost), source, estimated value, campaign association, and assignment details.
*   **`CRMLeadFollowUp`**: Activity logs linking to leads. Tracks contact dates, notes, and next follow-up action items.
*   **`CRMCompanyProfile`**: Singular table storing company branding details (name, address, tax ID, phone, email, logo file path).
*   **`CRMQuotation`**: Quotation header containing number, date, expiry date, total amount, customer details, status (Draft, Sent, Accepted, Declined), version counter, soft-delete boolean, and active BOM reference.
*   **`CRMQuotationItem`**: Line items within a quotation specifying material, quantities, discount percentages, unit price, and configured characteristics.
*   **`CRMQuotationVersion`**: Snapshot history storing full JSON data representing previous versions of a quotation.
*   **`CRMSalesOrder` & `CRMSalesOrderItem`**: Order headers and line items containing quantities, delivery dates, reference quotes, and processing status.
*   **`CRMInvoice`**: Official invoice headers containing payment terms, status (Unpaid, Paid, Overdue, Cancelled), total amount due, and links to the source quotation/sales order.

### ERP & Manufacturing (BOM)
*   **`Material`**: Product records containing material codes, names, UOMs, costs, types (Raw, Finished, Assembly), and active statuses.
*   **`BOMHeader`**: Top-level descriptor for BOM assemblies. Tracks name, description, code, type (`smp_`, `hdr_`, `sup_`), revision, and deletion status.
*   **`BOMSimple`**: Direct relations mapping parent assembly BOMs to child component materials.
*   **`GlobalCharacteristic`**: Defines characteristic options (e.g., thickness, finish, color, density) along with options constraints.
*   **`MaterialCharacteristicValue`**: Mappings of characteristics to material options.
*   **`SuperBOM` & `SuperBOMComponent`**: Multi-option configuration rules matching selected characteristic combinations to output component lists.

---

## 🔌 API Endpoint Reference

All endpoints (excluding core auth) require a Bearer JWT Token in the Authorization header.

### 🔑 Authentication
*   `POST /login` - Accepts login credentials and returns a JWT token.
*   `GET /api/v1/auth/me` - Validates the active token and returns the current user profile.

### 📊 Dashboard
*   `GET /api/dashboard/summary` - Aggregates data for leads, quotations, invoices, and sales performance.
*   `GET /api/quotations/stats` - Returns counts and amounts grouped by quotation status.

### 📣 Campaigns & Leads
*   `GET | POST | PUT | DELETE /api/campaigns` - Manage campaigns.
*   `PATCH /api/campaigns/{id}/restore` - Restore soft-deleted campaigns.
*   `GET | POST | PUT | DELETE /api/leads` - Manage leads.
*   `GET | POST /api/leads/{id}/followups` - Log or retrieve follow-up activity history for a lead.
*   `DELETE /api/leads/followups/{followup_id}` - Delete a follow-up log.
*   `GET /api/tasks/upcoming` - Fetches calendar/todo tasks due soon based on lead follow-ups.

### 📝 Quotations, Sales Orders, & Invoices
*   `GET | POST /api/quotations` - Query quotation listing or create a new quotation.
*   `GET | PUT | DELETE /api/quotations/{id}` - Retrieve details, update, or soft-delete a quotation.
*   `PATCH /api/quotations/{id}/restore` - Restore a soft-deleted quotation.
*   `PATCH /api/quotations/{id}/status` - Quick transition for quotation status.
*   `GET /api/quotations/{id}/versions` - List historical versions.
*   `GET /api/quotations/{id}/versions/{version_number}` - Retrieve a specific historical snapshot.
*   `POST /api/quotations/{id}/versions/{version_number}/restore` - Revert the quotation to a previous version.
*   `GET /api/quotations/{id}/pdf` - Generate and stream a formal PDF document.
*   `POST /api/quotations/{id}/convert-to-so` - Convert accepted quotation to a Sales Order.
*   `POST /api/quotations/{id}/convert` - Direct conversion from quotation to invoice.
*   `GET | POST /api/sales-orders` - Manage sales orders.
*   `GET | PATCH | DELETE /api/sales-orders/{id}` - Retrieve, update, or cancel sales orders.
*   `POST /api/sales-orders/{id}/convert-to-invoice` - Convert sales order to invoice.
*   `GET /api/sales-orders/{id}/pdf` - Generate and stream a Sales Order PDF.
*   `GET | DELETE /api/invoices` - Query invoice records or delete/cancel them.
*   `PATCH /api/invoices/{id}/status` - Mark invoice as Paid, Unpaid, or Cancelled.
*   `GET /api/invoices/{id}/pdf` - Generate and stream an Invoice PDF.

### ⚙️ BOM & Materials
*   `GET /api/materials` - List registered inventory materials.
*   `GET /api/boms` - List active, non-archived BOM structures.
*   `GET /api/boms/{bom_id}/class-characteristics` - Fetch characteristics associated with a configurable BOM.
*   `POST /api/boms/resolve-components` - Resolves component choices based on selected characteristics.

---

## 🛠️ Technology Stack & Dependencies

### Frontend
*   **React 19.2.4** - Core UI framework.
*   **Vite 7.2.4** - Build tool and development server.
*   **TailwindCSS v4** - Styling utility engine.
*   **Framer Motion 12.34.0** - Animations.
*   **Recharts 3.7.0** - Analytics charts.
*   **Lucide React 0.563.0** - Vector icon pack.
*   **React Router Dom 7.13.0** - App navigation.
*   **Axios 1.7.9** - HTTP client.

### Backend
*   **FastAPI 0.109.0** - High-performance web framework.
*   **SQLAlchemy 2.0.25** - Database ORM layer.
*   **Uvicorn 0.27.0** - ASGI web server.
*   **Pydantic 2.5.3** - Data serialization & validation.
*   **ReportLab 4.2.0** - PDF generation engine.
*   **PyJWT / python-jose** - Authentication and security tokens.
*   **SQLite** - Local embedded database.

---

## 💻 Installation & Setup

### Prerequisites
*   [Node.js](https://nodejs.org/) (v18 or higher recommended)
*   [Python 3.10+](https://www.python.org/)

### 1. Repository Initial Install
Install the development runner dependencies in the root workspace folder:
```bash
npm install
```

### 2. Backend Setup
1.  Navigate to the `backend` folder:
    ```bash
    cd backend
    ```
2.  Create and activate a python virtual environment:
    ```bash
    python -m venv venv
    # Windows (PowerShell):
    .\venv\Scripts\Activate.ps1
    # macOS/Linux:
    source venv/bin/activate
    ```
3.  Install dependencies:
    ```bash
    pip install -r requirements.txt
    ```
4.  Run database migrations and seed default configuration data:
    ```bash
    alembic upgrade head
    python seed_bopp_demo.py
    ```
5.  Start backend server in development mode:
    ```bash
    python main.py
    ```
    The server will run on `http://localhost:8000`.

### 3. Frontend Setup
1.  In a new terminal window, navigate to the `frontend` folder:
    ```bash
    cd frontend
    ```
2.  Install packages:
    ```bash
    npm install
    ```
3.  Run the local Vite server:
    ```bash
    npm run dev
    ```
    The UI will run on `http://localhost:5173`.

### 4. Running the Desktop Application (Electron Shell)
To run the full app locally with the frontend and backend running concurrently within Electron, run this command from the **root workspace directory**:
```bash
npm start
```
This script starts the FastAPI backend and Vite, waits for the backend readiness endpoint and frontend, and then launches Electron. Closing the desktop application stops the development processes. The backend launcher uses `backend/venv` when present and otherwise uses the system Python. Install `backend/requirements.txt` in that environment first.

---

## 🔌 Helper & Utility Scripts (Backend)

The `backend/` directory contains several CLI scripts to seed, migrate, and inspect data:

*   **`seed_bopp_demo.py`:** Drops existing tables (if needed), runs DB setup, and seeds admin profiles, CRM campaigns, leads, company profiles, materials, and sample BOM configurations (Simple `smp_`, Hierarchical `hdr_`, and Super `sup_` versions).
*   **`populate_elite_super_bom.py`:** Generates advanced characteristic matrices and options for testing complex configuration combinations.
*   **`refresh_config_tables.py`:** Cleanses and re-populates system configuration tables and parameters.
*   **`sync_bom_systems.py`:** Checks structural consistency between materials lists and active BOM headers.
*   **`migrate_dependency_rules.py`:** Evaluates and upgrades rules dictating how characteristics trigger component changes.
*   **`check_schema.py` & `list_tables.py`:** Simple SQLite inspector tools to list tables and display columns.

---

## 🧪 Testing & QA

Run backend unit tests:
```bash
cd backend
python -m unittest discover -s tests -v
```

Verify frontend linting and compilation:
```bash
cd frontend
npm run lint
npm run build
```

---

## 📦 Production Builds & Packaging

To compile the backend, build the frontend, and bundle everything into a desktop installer:

1.  Navigate to the `electron` directory:
    ```bash
    cd electron
    ```
2.  Execute the build command:
    ```bash
    npm run build
    ```

### Package Execution Internals:
*   **Frontend compilation:** React bundle is built and outputted into `frontend/dist/`.
*   **Backend PyInstaller compilation:** Compiles python backend using PyInstaller into a standalone executable:
    ```bash
    python -m PyInstaller --noconfirm --clean --name app --distpath dist --workpath build --collect-submodules passlib.handlers main.py
    ```
*   **Electron builder packager:** Copies the compiled frontend pages and the compiled backend executable into the application resources path, then wraps them inside an NSIS Windows installer (`.exe`).

### Production Runtime Paths:
When running via the installed package, files are stored under:
*   **Runtime Root:** `C:\Users\<User>\Desktop\crm-desktop\`
*   **Database Path:** `C:\Users\<User>\Desktop\crm-desktop\bopp_erp.db`
*   **Uploads & Log files:** `C:\Users\<User>\Desktop\crm-desktop\uploads` and `error_debug.log`.

### Default Login Credentials (Seeded):
*   **Email:** `admin@test.com`
*   **Password:** `admin123`
