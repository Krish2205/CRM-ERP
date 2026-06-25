# CRM & ERP Manufacturing Desktop Application

A modern, high-performance, and feature-rich desktop application integrating Customer Relationship Management (CRM) and Enterprise Resource Planning (ERP) / Manufacturing Bill of Materials (BOM) management. The application features a robust FastAPI backend, a dynamic React (Vite + TailwindCSS) frontend, and runs seamlessly inside an Electron desktop environment.

---

## 🚀 Key Features

### 1. CRM Suite
- **Campaign Management:** Plan, launch, and monitor marketing campaigns.
- **Lead Tracking:** Create, qualify, and manage business leads.
- **Quotation System:** Generate, update, and track quotations. Includes soft-delete/restore capabilities.
- **Invoice Conversion:** Easily convert accepted quotations into invoices, complete with business-rule safeguards.

### 2. ERP & Manufacturing (BOM)
- **Bill of Materials (BOM) Management:** Structured management for different types of BOMs:
  - **Simple (`smp_`):** Standard single-level BOMs.
  - **Hierarchical (`hdr_`):** Nested and layered component lists.
  - **Super (`sup_`):** Highly configurable master lists with component resolution.
- **BOM Resolution Engine:** Dynamically resolves component selections based on class characteristics.
- **Visibility Safeguards:** Archived or deleted BOMs are filtered out of quotation listings automatically.

### 3. Administration & Configuration
- **Security & Auth:** JWT-based user authentication, role management, and protected routes.
- **Company Profile Manager:** Maintain company-wide profiles and configuration settings.

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite, TailwindCSS (v4), Framer Motion, Recharts, Lucide Icons, React Router Dom |
| **Backend** | Python 3.x, FastAPI, SQLAlchemy 2.0, Alembic, SQLite, Pydantic |
| **Desktop Shell** | Electron (v30.0.0), Electron Builder |
| **Build Tools** | PyInstaller (for backend compiling), concurrently, wait-on |

---

## 📁 Project Structure

```text
CRM/
├── backend/                  # FastAPI Application
│   ├── app/                  # Main backend source code
│   │   ├── api/              # API endpoints and routers
│   │   ├── core/             # Configuration and security details
│   │   ├── db/               # Database connection and sessions
│   │   ├── models/           # SQLAlchemy models
│   │   ├── schemas/          # Pydantic validation schemas
│   │   └── services/         # Business logic services
│   ├── alembic/              # Database migration history
│   ├── tests/                # Backend unit tests
│   └── requirements.txt      # Python dependencies
├── frontend/                 # React SPA (Vite + Tailwind)
│   ├── src/
│   │   ├── app/              # Router and state entry
│   │   ├── features/         # Feature modules (admin, auth, crm, manufacturing)
│   │   └── shared/           # Reusable UI components & utilities
│   └── package.json          # Frontend packages & scripts
├── electron/                 # Electron Desktop wrapper
│   ├── main.js               # Main process entry
│   ├── installer.nsh         # NSIS setup script for installer customizing
│   └── package.json          # Electron build configurations
└── package.json              # Root workspace package and runner scripts
```

---

## 💻 Development Setup

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [Python 3.10+] (https://www.python.org/)

### 1. Root Installation
First, install root development dependencies:
```bash
npm install
```

### 2. Backend Setup
1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   python -m venv venv
   # On Windows (PowerShell):
   .\venv\Scripts\Activate.ps1
   # On macOS/Linux:
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run database migrations and seed the database:
   ```bash
   # Run migrations
   alembic upgrade head
   # Seed demo data
   python seed_bopp_demo.py
   ```
5. Run backend in development mode:
   ```bash
   python main.py
   ```
   The backend will be available at `http://localhost:8000`.

### 3. Frontend Setup
1. Navigate to the `frontend` directory:
   ```bash
   cd ../frontend
   ```
2. Install frontend packages:
   ```bash
   npm install
   ```
3. Run Vite server:
   ```bash
   npm run dev
   ```
   The frontend will be available at `http://localhost:5173`.

### 4. Running the Complete App locally (Electron Shell)
From the root directory of the project, run:
```bash
npm start
```
This command concurrently starts the frontend development server and launches Electron once the frontend is responsive.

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

## 📦 Packaging & Production Build

To bundle the application into a single executable installer (`.exe`) for Windows:

1. Navigate to the `electron` directory:
   ```bash
   cd electron
   ```
2. Run the production build command:
   ```bash
   npm run build
   ```
   This will:
   - Build the frontend bundle into `/frontend/dist`.
   - Compile the python backend using PyInstaller into executable binary formats under `/backend/dist`.
   - Package both bundles using `electron-builder` to create an installer inside `/electron/dist`.

---

## 💾 Data Locations & Default Credentials

During production runtime (via Electron installation):
- **User Files:** Created in `Desktop/crm-desktop/` on the user's computer.
- **Database Path:** `C:\Users\<User>\Desktop\crm-desktop\bopp_erp.db`
- **Uploads & Logs:** Saved in the same `crm-desktop` folder.

### Default Login credentials:
- **Email:** `admin@test.com`
- **Password:** `admin123`
