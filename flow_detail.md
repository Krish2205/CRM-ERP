# 🔄 Application Flow & Architecture - Detailed Guide

## 📋 Table of Contents
1. [Overview](#overview)
2. [Page Navigation Flow](#page-navigation-flow)
3. [Authentication Flow](#authentication-flow)
4. [BOM Management Flow](#bom-management-flow)
5. [Data Display & Component Communication](#data-display--component-communication)
6. [User Actions & State Management](#user-actions--state-management)
7. [Real-time Updates & Refresh Mechanisms](#real-time-updates--refresh-mechanisms)

---

## Overview

This is a **Multi-Level Bill of Materials (BOM) Management System** built with:
- **Frontend**: React + Vite (runs on port 5174)
- **Backend**: FastAPI + SQLAlchemy (runs on port 8000)
- **Database**: SQLite (stores all manufacturing data)

The application manages:
- ✅ Materials and their hierarchies
- ✅ Multiple BOMs per material with revision control
- ✅ Component-level details (quantity, unit cost, scrap %)
- ✅ Characteristics and variants
- ✅ Cost calculations with rollup
- ✅ Revision history and change tracking

---

## Page Navigation Flow

### 1. **Login Page** (`/login`)
```
[User Credentials] 
    ↓ POST /auth/login
[Backend JWT Token Generation]
    ↓ (token stored in localStorage)
→ [Dashboard Page - Main Entry Point]
```

**What Happens:**
- User enters email: `admin@test.com`, password: `admin123`
- Frontend calls: `POST /api/v1/auth/login`
- Backend returns JWT token with user_id
- Token stored in `localStorage.auth_token`
- User redirected to Dashboard

**File**: `frontend/src/pages/Login.jsx`

---

### 2. **Dashboard** (`/`)
```
[Landing Page with Navigation Menu]
├─→ Materials
├─→ BOM Management
├─→ Production Routing
├─→ Costing Analysis
├─→ Production Orders
└─→ Other CRM Pages (Leads, Campaigns, etc.)
```

**What Happens:**
- Shows main navigation menu
- User can choose which module to access
- All protected routes check for valid token
- DashboardLayout wraps all pages

**File**: `frontend/src/pages/Dashboard.jsx`

---

### 3. **Material Master** (`/materials`)
```
[Material Master Page]
    ↓ GET /api/v1/materials
[Display List of All Materials]
    ├─ Material ID
    ├─ Material Code
    ├─ Material Name
    ├─ UOM (Unit of Measurement)
    ├─ Category
    └─ Base Cost
```

**What Happens:**
- Lists all materials in the system
- Used as reference for component selection
- Each material can have multiple BOMs

**File**: `frontend/src/pages/bom/MaterialMaster.jsx`

---

### 4. **BOM Management** (`/bom`)
```
[BOM Management - List Page]
    ↓
    ├─ Material Selection Filter
    ├─ Status Filter (Draft, Released, etc.)
    └─ BOM List Display
        ├─ BOM Number
        ├─ BOM Name
        ├─ Material Name
        ├─ Revision
        ├─ Status
        └─ [Click to View Details]
                ↓
            → [BOMDetails Page - Main Working Page]
```

**What Happens:**
- GET request to `/api/v1/bom` to fetch all BOMs
- Optional filters: `material_id`, `status`, `bom_type`, `is_active`
- Click any BOM row to navigate to details page
- URL becomes: `/bom/{bom_id}`

**File**: `frontend/src/pages/bom/BOMManagement.jsx`

---

## BOM Management Flow (Detailed)

### **BOM Details Page** (`/bom/:id`) - THE MAIN PAGE
This is where all the action happens!

```
┌─────────────────────────────────────────┐
│         BOM Details Page                │
│  (This is the core working interface)   │
└─────────────────────────────────────────┘
        │
        ├─→ [BOM Header Info]
        │   ├─ BOM Number
        │   ├─ Revision
        │   ├─ Status Badge
        │   └─ Material Name
        │
        ├─→ [Tab Navigation - 4 Tabs]
        │   │
        │   ├─ TAB 1: Component Editor (DEFAULT)
        │   ├─ TAB 2: BOM Tree View
        │   ├─ TAB 3: Revision History
        │   └─ TAB 4: Costing Analysis
        │
        └─→ [Right Sidebar]
            ├─ Cost Display Card
            ├─ Cost Simulation Button
            └─ Available Characteristics
```

**File**: `frontend/src/pages/bom/BOMDetails.jsx`

---

### **TAB 1: Component Editor**

```
┌──────────────────────────────────────┐
│   Component Editor Tab               │
│   (Manage BOM line items)            │
└──────────────────────────────────────┘
        │
    ┌───┴───┐
    │       │
    ↓       ↓
[Add]    [Table]
Button   ├─ Sequence
         ├─ Component Code
         ├─ Component Name
         ├─ Quantity
         ├─ UOM
         ├─ Scrap %
         ├─ [Edit] [Delete]
         └─ ... (more rows)

[Flow: Add Component]
1. User clicks "Add Component" button
2. Modal opens with form
3. User selects material from dropdown
4. Fills in: Quantity, UOM, Scrap %
5. Clicks Submit
6. POST /api/v1/bom/{id}/components
7. Backend:
   - Adds new BOMComponent row
   - Updates BOM revision (A→B, B→C, etc)
   - Creates BOMRevisionHistory record
   - Returns updated BOM
8. Frontend:
   - Component appears in table
   - Tree refreshes automatically
   - Revision history updates
   - Alert: "✅ BOM updated and revision saved!"

[Flow: Edit Component]
1. User clicks pencil icon on component row
2. Component details become editable
3. User changes Quantity/UOM/Scrap %
4. Clicks Save button
5. POST /api/v1/bom/{id}/components (with component ID)
6. Backend updates existing component
7. Frontend reflects changes

[Flow: Delete Component]
1. User clicks trash icon
2. Confirmation dialog appears
3. User confirms deletion
4. Component filtered from array
5. POST /api/v1/bom/{id}/components (without deleted item)
6. Backend identifies missing component ID
   - It's not in the "kept_component_ids"
   - Marks it for deletion
   - Executes db.delete()
7. Component permanently removed from DB
8. Frontend updates table
```

**Files**: 
- `frontend/src/components/bom/BOMEditor.jsx`
- `frontend/src/components/bom/BOMAddComponentModal.jsx`

---

### **TAB 2: BOM Tree View**

```
┌──────────────────────────────────────┐
│   BOM Tree View Tab                  │
│   (Hierarchical Structure)           │
└──────────────────────────────────────┘
        │
    [Material Tree Display]
    ├─ Material Name (Root)
    │  ├─ Level 1 Components
    │  │  ├─ Component Code
    │  │  ├─ Component Name
    │  │  ├─ Quantity | UOM
    │  │  └─ Cost rollup
    │  │
    │  └─ [Expandable Nodes]
    │     Click to expand/collapse
    │
[Flow: Display Tree]
1. Page load: GET /api/v1/bom/{id}/tree
2. Backend returns BOMTreeNode structure:
   {
     id: 1,
     material_id: 1,
     material_code: "MAT001",
     material_name: "Main Product",
     quantity: 1,
     unit_cost: 100,
     children: [
       {
         material_code: "SUB001",
         material_name: "Sub-assembly",
         quantity: 2,
         children: [...]
       }
     ]
   }
3. Frontend renders recursive tree structure
4. Each node shows:
   - Material code and name
   - Quantity needed
   - Unit cost
   - Collapsed/expanded state
5. User clicks expand/collapse arrows
   - Toggle visibility of child components

[Flow: Tree Auto-Refresh After Component Change]
1. User adds/edits/deletes component in Editor tab
2. In BOMEditor.jsx: onComponentsChanged() called
3. BOMDetails.jsx: refreshBOMTree() function executed
4. GET /api/v1/bom/{id}/tree (fresh data)
5. setBomTree(newData)
6. BOMTreeRenderer re-renders with new data
7. User sees updated tree immediately
```

**Files**: 
- `frontend/src/components/bom/BOMTreeRenderer.jsx`
- `frontend/src/hooks/useBOM.js` (for initial tree loading)

---

### **TAB 3: Revision History**

```
┌──────────────────────────────────────┐
│   Revision History Tab               │
│   (Change Tracking)                  │
└──────────────────────────────────────┘
        │
    [History Records Listed]
    ├─ Revision: A
    │  ├─ Date: 2024-03-19 10:30 AM
    │  ├─ Changed By: User ID 1
    │  ├─ Description: Initial BOM creation
    │  └─ Reason: New product design
    │
    ├─ Revision: B
    │  ├─ Date: 2024-03-19 11:15 AM
    │  ├─ Changed By: User ID 1
    │  ├─ Description: Component updates
    │  └─ Reason: Supplier change
    │
    └─ Revision: C
       ├─ Date: 2024-03-19 14:45 PM
       ├─ Changed By: User ID 1
       ├─ Description: Component updates
       └─ Reason: Cost optimization

[Flow: Display Revision History]
1. Page load: GET /api/v1/bom/{id}/revisions
2. Backend returns list of BOMRevisionHistory records
3. Frontend displays each revision with:
   - Revision letter/number
   - Timestamp
   - User who made change (changed_by)
   - What changed (change_description)
   - Why it changed (reason)
4. Records sorted by date (newest first)

[Flow: History Update On Component Change]
1. User modifies component in Editor tab
2. POST /api/v1/bom/{id}/components
3. Backend automatically:
   - Increments BOM revision
   - Creates new BOMRevisionHistory entry
     {
       bom_id: 10,
       revision_number: "B",
       change_description: "Component updates",
       changed_by: 1 (from JWT token),
       revision_date: NOW()
     }
4. Frontend: setRefreshKey(prev => prev + 1)
5. BOMRevisionHistory useEffect triggered
6. GET /api/v1/bom/{id}/revisions (fresh data)
7. New revision appears in list immediately
```

**Files**: 
- `frontend/src/components/bom/BOMRevisionHistory.jsx`

---

### **TAB 4: Costing Analysis**

```
┌──────────────────────────────────────┐
│   Costing Analysis Tab               │
│   (Cost Breakdown & Simulation)      │
└──────────────────────────────────────┘
        │
    [Cost Summary Card]
    ├─ Material Cost: $2,500
    ├─ Labor Cost: $500
    ├─ Overhead: $1,000
    └─ Total Cost: $4,000
        │
    [Cost Simulation Button]
    └─ Opens drawer to adjust values
       - Change quantities
       - Change unit costs
       - See impact on total cost
        │
    [Individual Component Costs]
    ├─ Component 1: $100 x 2 = $200
    ├─ Component 2: $50 x 5 = $250
    └─ ... (cost rollup calculation)

[Flow: Calculate Total Cost]
1. Backend calculates after each save:
   Total = Sum of (component_unit_cost × quantity × (1 - scrap_percent/100))
2. Cost = Σ(unit_cost_i × qty_i × (1 - scrap%_i/100))
3. GET /api/v1/bom/{id}/tree returns costs in tree structure
4. Frontend displays hierarchical cost breakdown
```

**Files**: 
- `frontend/src/components/bom/CostSimulationDrawer.jsx`
- `frontend/src/pages/bom/CostingAnalysis.jsx`

---

## Authentication Flow

```
┌───────────────────────────────────────────┐
│     AUTHENTICATION & AUTHORIZATION        │
└───────────────────────────────────────────┘

[1. LOGIN ATTEMPT]
    ↓
User enters credentials
    ↓
POST /api/v1/auth/login
{
  "email": "admin@test.com",
  "password": "admin123"
}
    ↓
Backend validates:
  - User exists in Users table
  - Password matches (hashed)
    ↓
[2. JWT TOKEN GENERATION]
    ↓
Backend creates JWT:
{
  "sub": "1",        // user_id
  "exp": 1711000000  // expiration
}
Signed with SECRET_KEY
    ↓
Returns to frontend:
{
  "access_token": "eyJhbGc...",
  "token_type": "bearer"
}
    ↓
[3. TOKEN STORAGE]
    ↓
Frontend stores in localStorage:
localStorage.setItem('auth_token', token)
    ↓
[4. AUTHENTICATED REQUESTS]
    ↓
Every API call includes:
Authorization: Bearer eyJhbGc...
    ↓
Backend validates token:
  - Decode JWT using SECRET_KEY
  - Extract user_id from "sub"
  - Pass user_id to endpoint via Depends(get_current_user)
    ↓
[5. PROTECTED ROUTES]
    ↓
React ProtectedRoute wrapper checks:
- If token exists in localStorage
- Yes → Render page
- No → Redirect to /login
```

**Backend Files**: 
- `backend/app/core/security.py` (JWT handling)
- `backend/app/api/v1/endpoints/auth.py` (login endpoint)

**Frontend Files**: 
- `frontend/src/pages/Login.jsx` (login form)
- `frontend/src/services/api.js` (request interceptor adds token)

---

## Data Display & Component Communication

### **Component Hierarchy**

```
BOMDetails.jsx (Main Page Container)
├─ State Management:
│  ├─ bomTree (hierarchical BOM structure)
│  ├─ bomDetails (full BOM with components array)
│  ├─ characteristics (selected variant values)
│  ├─ activeTab (which tab is showing)
│  └─ refreshKey (trigger re-renders)
│
├─ Child Component 1: BOMEditor
│  │  (Component table for add/edit/delete)
│  └─ Props: bomId, bom, onComponentsChanged
│     Event: onComponentsChanged() → refresh tree & history
│
├─ Child Component 2: BOMTreeRenderer
│  │  (Hierarchical tree display)
│  └─ Props: bomTree, onNodeClick
│
├─ Child Component 3: BOMRevisionHistory
│  │  (Change tracking)
│  └─ Props: bomId, refreshKey
│     Trigger: useEffect on refreshKey change
│
└─ Child Component 4: CharacteristicsDisplay
   │  (Read-only selected values)
   └─ Props: characteristics (object of selections)
```

### **Data Flow Example: Adding a Component**

```
[1] User clicks "Add Component" button
    ↓
[2] BOMEditor.jsx's handleAddComponent()
    {
      component_id: 5,
      quantity: 2.5,
      uom: "KG",
      scrap_percent: 5
    }
    ↓
[3] Sends to backend: POST /api/v1/bom/10/components
[4] Backend processes:
    - Creates BOMComponent row
    - Updates BOM revision (A → B)
    - Creates BOMRevisionHistory entry
    - Returns updated BOM with components array
    ↓
[5] Frontend receives response
    - Updates local components state
    - Calls onComponentsChanged()
    ↓
[6] BOMDetails.jsx's onComponentsChanged triggers:
    a) refreshBOMTree() - fetches fresh tree data
    b) setRefreshKey(prev => prev + 1) - triggers history refresh
    ↓
[7] Components re-render with new data:
    - BOMEditor table shows new component
    - BOMTreeRenderer shows updated hierarchy
    - BOMRevisionHistory shows new entry
```

---

## User Actions & State Management

### **React State Management (Using Hooks)**

```javascript
// In BOMDetails.jsx
const [bomTree, setBomTree] = useState(initialBomTree);
// Purpose: Store hierarchical tree for display
// Updated: Manual via refreshBOMTree()
// Used by: BOMTreeRenderer component

const [bomDetails, setBomDetails] = useState(null);
// Purpose: Store full BOM with components array
// Updated: When page loads, after component save
// Used by: BOMEditor component

const [characteristics, setCharacteristics] = useState({});
// Purpose: Store selected characteristic values
// Updated: When user selects in selector
// Used by: CharacteristicsDisplay component

const [refreshKey, setRefreshKey] = useState(0);
// Purpose: Trigger re-renders on component change
// Updated: Incremented after each save
// Used by: BOMRevisionHistory useEffect dependency
```

### **User Action Sequence**

```
USER ACTION                 FRONTEND HANDLER           BACKEND API            DATABASE
───────────────────────────────────────────────────────────────────────────────────
Add Component       →  handleAddComponent()    →  POST /bom/{id}/components  →  INSERT BOMComponent
                                                   UPDATE BOMHeader.revision
                                                   INSERT BOMRevisionHistory

Edit Component      →  handleSaveEdit()        →  POST /bom/{id}/components  →  UPDATE BOMComponent
                                                   UPDATE BOMHeader.revision
                                                   INSERT BOMRevisionHistory

Delete Component    →  handleRemoveComponent()  →  POST /bom/{id}/components  →  DELETE BOMComponent
                        (filter from array)       (no component in list)      UPDATE BOMHeader.revision
                                                   INSERT BOMRevisionHistory

Select Material     →  onMaterialSelect()       →  GET /bom?material_id=X    →  SELECT from bom_headers
                        (load BOM for material)

View Revision Hist. →  useEffect()              →  GET /bom/{id}/revisions   →  SELECT from bom_revision_history

Simulate Cost       →  handleCostSimulation()   →  (client-side calculation)  →  (no database change)
```

---

## Real-time Updates & Refresh Mechanisms

### **Auto-Refresh Triggers**

```
EVENT TRIGGER                          REFRESH ACTION
─────────────────────────────────────────────────────────
Component saved                  →  1. refreshBOMTree()
                                 2. setRefreshKey(++)(triggers BOMRevisionHistory)
                                 3. Reload bomDetails from /bom/{id}

User navigates away & back       →  useBOMTree hook re-fetches data
                                 Initial tree load from /bom/{id}/tree

20-second auto-refresh (optional) → (Can be added via setInterval)

Manual refresh button click      →  refreshBOMTree()
                                    + reload all child components
```

### **Refresh Flow Example**

```
User deletes a component and clicks Submit
    ↓
BOMEditor posts to backend with N-1 components
    ↓
Backend deletes missing component from DB
    ↓
Frontend receives success response
    ↓
[Multi-step refresh happens]
    ├─ refreshBOMTree() called
    │  └─ GET /api/v1/bom/{id}/tree
    │     └─ Set bomTree state → BOMTreeRenderer re-renders
    │
    ├─ setRefreshKey(prev => prev + 1)
    │  └─ BOMRevisionHistory useEffect triggered
    │     └─ GET /api/v1/bom/{id}/revisions
    │        └─ History displays new "Component updates" entry
    │
    └─ Reload bomDetails
       └─ GET /api/v1/bom/{id}
          └─ BOMEditor shows updated components list
    ↓
User sees all tabs updated in real-time
```

---

## Complete User Journey

### **Typical User Session**

```
1. User logs in at /login
   ↓
2. Redirected to Dashboard (/)
   ↓
3. User clicks "BOM Management"
   ↓
4. Sees list of BOMs at /bom
   ↓
5. Clicks a BOM (e.g., "TESTING - Rev A")
   ↓
6. Navigates to /bom/10 (BOMDetails page)
   It loads 4 tabs:
   ├─ Component Editor (active)
   ├─ BOM Tree
   ├─ Revision History  
   └─ Costing Analysis
   ↓
7. User performs actions on Component Editor:
   a) Click "Add Component"
   b) Select material from dropdown
   c) Enter quantity (2.5 KG)
   d) Click Submit
   ↓
8. System gets confirmation:
   "✅ BOM updated and revision created"
   ↓
9. Automatically:
   - Component appears in Editor table
   - New component visible in Tree tab
   - Revision B created and shown in History
   - Total cost updated
   ↓
10. User can edit/delete/add more components
    ↓
11. Log out or navigate to different page
    - Session maintained via JWT token in localStorage
    - Can return to /bom/10 and see all changes persisted
```

---

## Key Design Principles

✅ **Separation of Concerns**: Each component has single responsibility
✅ **Real-time Synchronization**: Changes reflected across all views immediately
✅ **Revision Control**: Every change tracked with timestamp and user
✅ **Cost Rollup**: Automatic calculation through BOM hierarchy
✅ **JWT Security**: All requests validated via token in Authorization header
✅ **Hierarchical Display**: Parent-child relationships visualized in tree view

---

## Architecture Summary Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    FRONTEND (React/Vite)                   │
│                    Port 5174                               │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  App.jsx (Router)                                   │   │
│  │  └─ Routes all pages                                │   │
│  │     ├─ /login → Login                              │   │
│  │     ├─ / → Dashboard + Layout                      │   │
│  │     ├─ /materials → MaterialMaster                 │   │
│  │     ├─ /bom → BOMManagement                        │   │
│  │     ├─ /bom/:id → BOMDetails ⭐ MAIN              │   │
│  │     │            (4 tabs inside)                   │   │
│  │     ├─ /routing → ProductionRouting                │   │
│  │     ├─ /costing → CostingAnalysis                  │   │
│  │     └─ /production → ProductionOrders              │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                         ↕ HTTPS
                    HTTP API Calls
                         ↕
┌─────────────────────────────────────────────────────────────┐
│                   BACKEND (FastAPI)                        │
│                    Port 8000                               │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  /api/v1/                                           │   │
│  │  ├─ /auth → Login, Logout                          │   │
│  │  ├─ /materials → CRUD materials                    │   │
│  │  ├─ /bom → BOM endpoints ⭐ MAIN                  │   │
│  │  │   ├─ POST /{id}/components (add/edit/delete)   │   │
│  │  │   ├─ GET /{id}/tree (hierarchical view)        │   │
│  │  │   ├─ GET /{id}/revisions (change history)      │   │
│  │  │   ├─ PUT /{id}/characteristics (selections)    │   │
│  │  │   └─ GET /{id}/characteristics (get selections) │   │
│  │  ├─ /bom-variants → Characteristics                │   │
│  │  ├─ /routing → Production routes                   │   │
│  │  └─ /costing → Cost calculations                   │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                         ↕ SQL
                   Database Queries
                         ↕
┌─────────────────────────────────────────────────────────────┐
│              DATABASE (SQLite)                             │
│              bopp_erp.db                                   │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Tables:                                             │   │
│  │  ├─ materials (all products/components)           │   │
│  │  ├─ bom_headers (BOM master records)              │   │
│  │  ├─ bom_components (BOM line items)               │   │
│  │  ├─ bom_revision_history (change tracking)        │   │
│  │  ├─ bom_selection_variant (characteristics)       │   │
│  │  ├─ users (login credentials)                     │   │
│  │  └─ ... (other tables)                            │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

