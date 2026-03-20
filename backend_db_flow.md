# 🗄️ Backend & Database Architecture - Detailed Guide

## 📋 Table of Contents
1. [Database Overview](#database-overview)
2. [Core Database Models](#core-database-models)
3. [Relationships & Foreign Keys](#relationships--foreign-keys)
4. [Backend API Endpoints](#backend-api-endpoints)
5. [Request & Response Flows](#request--response-flows)
6. [Data Validation & Business Logic](#data-validation--business-logic)
7. [Error Handling & Transactions](#error-handling--transactions)
8. [Authentication & Security](#authentication--security)

---

## Database Overview

### **Database Information**
- **Type**: SQLite
- **File**: `backend/bopp_erp.db`
- **Purpose**: Store all ERP and BOM management data
- **Architecture**: Relational database with strict foreign key constraints

### **Core Tables (11 Main Tables)**

```
┌────────────────────┐
│  users             │ (Authentication)
├────────────────────┤
│ id (PK)            │
│ email              │
│ password (hashed)  │
│ full_name          │
│ is_active          │
│ created_at         │
└────────────────────┘

┌────────────────────┐
│  materials         │ (Master data)
├────────────────────┤
│ id (PK)            │
│ code               │
│ name               │
│ category           │
│ uom                │
│ base_cost          │
│ is_active          │
└────────────────────┘

┌────────────────────────────────┐
│  bom_headers                   │ (BOM Master)
├────────────────────────────────┤
│ id (PK)                        │
│ bom_number                     │
│ revision                       │
│ bom_name                       │
│ material_id (FK) → materials   │
│ status                         │
│ is_primary                     │
│ created_at                     │
│ created_by (FK) → users        │
└────────────────────────────────┘

┌────────────────────────────────┐
│  bom_components                │ (Line items)
├────────────────────────────────┤
│ id (PK)                        │
│ bom_id (FK) → bom_headers      │
│ component_id (FK) → materials  │
│ sequence                       │
│ quantity                       │
│ uom                           │
│ scrap_percent                 │
│ yield_percent                 │
│ unit_cost                     │
│ is_optional                   │
│ is_critical                   │
│ is_phantom                    │
│ notes                         │
└────────────────────────────────┘

┌────────────────────────────────┐
│  bom_revision_history          │ (Change tracking)
├────────────────────────────────┤
│ id (PK)                        │
│ bom_id (FK) → bom_headers      │
│ revision_number                │
│ revision_date                  │
│ change_description             │
│ reason_for_change              │
│ changed_by (FK) → users        │
│ changes_summary                │
└────────────────────────────────┘

┌────────────────────────────────┐
│  bom_selection_variant         │ (Characteristics)
├────────────────────────────────┤
│ id (PK)                        │
│ bom_id (FK) → bom_headers      │
│ variant_code                   │
│ selections (JSON)              │
│ is_active                      │
│ created_at                     │
└────────────────────────────────┘

[Additional Tables: routing_steps, bom_alternates, bom_substitutes, etc.]
```

---

## Core Database Models

### **1. BOMHeader (Main BOM Record)**

**File**: `backend/app/models/bom.py`

```python
class BOMHeader(Base):
    __tablename__ = "bom_headers"
    
    # Primary Key
    id = Column(Integer, primary_key=True)
    
    # Identification
    bom_number = Column(String(50), nullable=False, index=True)  # e.g., "BOM-001"
    revision = Column(String(20), nullable=False, default="A")  # A, B, C or A.1, A.2
    bom_name = Column(String(200), nullable=True)               # e.g., "Canvas Bag Main"
    
    # Reference to Material
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    
    # Classification
    bom_type = Column(String(50), default="Manufacturing")      # Manufacturing, Service, Config, etc.
    status = Column(String(50), default="Draft")                # Draft, Released, Superseded, Active
    
    # Output Specifications
    output_qty = Column(Float, nullable=False, default=1.0)     # Qty produced per BOM
    output_uom = Column(String(20), nullable=True)              # e.g., "PC", "KG", "Box"
    batch_size = Column(Float, nullable=True)                   # Min/Std batch size
    
    # Effectivity Control (when BOM is valid)
    effectivity_type = Column(String(50), default="Immediate")  # Immediate, Serial, Date Range
    effective_from = Column(Date, nullable=True)                # Start date
    effective_to = Column(Date, nullable=True)                  # End date
    serial_from = Column(String(50), nullable=True)             # Serial number range
    serial_to = Column(String(50), nullable=True)
    
    # Cost & Time
    standard_cost = Column(Float, nullable=True)                # Pre-calculated total cost
    process_scrap_percent = Column(Float, default=0)            # Overall scrap %
    setup_time_hours = Column(Float, nullable=True)             # Setup time for production
    cycle_time_hours = Column(Float, nullable=True)             # Cycle time per unit
    
    # Documentation
    drawing_number = Column(String(100), nullable=True)         # Engineering drawing ref
    specification = Column(String(200), nullable=True)          # Spec reference
    notes = Column(Text, nullable=True)                         # General notes
    process_notes = Column(Text, nullable=True)                 # Production notes
    
    # Flags
    is_primary = Column(Boolean, default=True)                  # True = main BOM for material
    is_configurable = Column(Boolean, default=False)            # Allows customization
    is_phantom = Column(Boolean, default=False)                 # Virtual/not built
    is_active = Column(Boolean, default=True)                   # Soft delete flag
    
    # Audit Trail
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, onupdate=func.now())
    created_by = Column(Integer)                                # User ID
    approved_by = Column(Integer)                               # Approver ID
    approved_at = Column(DateTime, nullable=True)
    
    # Relationships
    material = relationship("Material")
    components = relationship("BOMComponent", cascade="all, delete-orphan")
```

**Example Record:**
```json
{
  "id": 10,
  "bom_number": "BOM-TESTING",
  "revision": "D",
  "bom_name": "Testing BOM - Canvas Bag",
  "material_id": 1,
  "status": "Active",
  "output_qty": 100,
  "output_uom": "PC",
  "is_primary": true,
  "is_active": true,
  "created_at": "2024-03-19 10:00:00",
  "components": [...]  // Array of BOMComponent objects
}
```

---

### **2. BOMComponent (Line Items)**

**File**: `backend/app/models/bom.py`

```python
class BOMComponent(Base):
    __tablename__ = "bom_components"
    
    # Primary Key
    id = Column(Integer, primary_key=True)
    
    # Foreign Keys
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False, index=True)
    component_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    
    # Sequencing
    sequence = Column(Integer, nullable=False)                  # 10, 20, 30, etc.
    find_number = Column(String(50), nullable=True)             # Assembly position
    reference_designator = Column(String(200), nullable=True)   # Part designation
    
    # Quantity & UOM
    quantity = Column(Float, nullable=False)                    # e.g., 2.5
    uom = Column(String(20), nullable=False)                    # e.g., "KG", "PC", "M"
    quantity_per_assembly = Column(Float, nullable=True)        # Qty per assembly
    
    # Loss & Yield
    scrap_percent = Column(Float, default=0)                    # Scrap during production
    yield_percent = Column(Float, default=100)                  # Usable %
    
    # Component Classification
    is_critical = Column(Boolean, default=False)                # Critical path item
    is_optional = Column(Boolean, default=False)                # Optional assembly
    is_phantom = Column(Boolean, default=False)                 # Virtual component
    
    # Cost
    unit_cost = Column(Float, nullable=True)                    # Cost per unit
    extended_cost = Column(Float, nullable=True)                # Qty × Unit Cost
    
    # Effectivity
    effective_from = Column(Date, nullable=True)
    effective_to = Column(Date, nullable=True)
    
    # Notes
    notes = Column(Text, nullable=True)
    
    # Relationships
    bom_header = relationship("BOMHeader")
    component = relationship("Material", foreign_keys=[component_id])
```

**Example Record:**
```json
{
  "id": 1,
  "bom_id": 10,
  "component_id": 5,
  "sequence": 10,
  "quantity": 2.5,
  "uom": "KG",
  "scrap_percent": 5,
  "yield_percent": 100,
  "unit_cost": 50,
  "extended_cost": 125,
  "is_optional": false,
  "notes": "Main material for canvas"
}
```

---

### **3. BOMRevisionHistory (Change Tracking)**

**File**: `backend/app/models/bom.py`

```python
class BOMRevisionHistory(Base):
    __tablename__ = "bom_revision_history"
    
    # Primary Key
    id = Column(Integer, primary_key=True)
    
    # Foreign Key
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False)
    
    # Revision Info
    revision_number = Column(String(20), nullable=False)        # "A", "B", "C"
    revision_date = Column(DateTime, server_default=func.now()) # NOW()
    
    # Change Details
    change_description = Column(Text, nullable=False)           # What changed
    reason_for_change = Column(Text, nullable=True)             # Why changed
    
    # Audit
    changed_by = Column(Integer, nullable=True)                 # User ID who made change
    approved_by = Column(Integer, nullable=True)                # Approver
    changes_summary = Column(Text, nullable=True)               # Summary of changes
```

**Example Record:**
```json
{
  "id": 42,
  "bom_id": 10,
  "revision_number": "D",
  "revision_date": "2024-03-19 14:45:30",
  "change_description": "Component updates",
  "reason_for_change": "Cost optimization",
  "changed_by": 1,
  "approved_by": 2,
  "changes_summary": "Added Material ID 5, Removed Material ID 3"
}
```

---

### **4. BOMSelectionVariant (Characteristics)**

**File**: `backend/app/models/bom.py`

```python
class BOMSelectionVariant(Base):
    __tablename__ = "bom_selection_variants"
    
    # Primary Key
    id = Column(Integer, primary_key=True)
    
    # Foreign Key
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False)
    
    # Variant Data
    variant_code = Column(String(100), nullable=True)           # e.g., "VAR-001"
    selections = Column(String(1000), nullable=True)            # JSON stored as TEXT
    is_active = Column(Boolean, default=True)
    
    # Audit
    created_at = Column(DateTime, server_default=func.now())
```

**Example Record:**
```json
{
  "id": 5,
  "bom_id": 10,
  "variant_code": "VAR-STD",
  "selections": {
    "size": "Large",
    "color": "Black",
    "material_type": "Canvas",
    "handles": "Premium Leather"
  },
  "is_active": true
}
```

---

### **5. Material (Master Data)**

**File**: `backend/app/models/material.py`

```python
class Material(Base):
    __tablename__ = "materials"
    
    # Primary Key
    id = Column(Integer, primary_key=True)
    
    # Identification
    code = Column(String(50), nullable=False, unique=True, index=True)     # "MAT-001"
    name = Column(String(200), nullable=False)                             # "Canvas Fabric"
    
    # Classification
    category = Column(String(100), nullable=True)                          # "Fabric", "Hardware", etc.
    material_type = Column(String(100), nullable=True)                     # Raw, Component, Sub-assembly
    
    # Specifications
    base_uom = Column(String(20), nullable=True)                           # Base unit of measure
    description = Column(Text, nullable=True)
    
    # Cost
    base_cost = Column(Float, nullable=True)                               # Cost per base UOM
    supplier_price = Column(Float, nullable=True)
    
    # Flags
    is_raw_material = Column(Boolean, default=False)
    is_component = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    
    # Audit
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, onupdate=func.now())
```

**Example Record:**
```json
{
  "id": 1,
  "code": "MAT-CANVAS-BLK-MAIN",
  "name": "Canvas Fabric - Main",
  "category": "Raw Material",
  "base_uom": "KG",
  "base_cost": 50,
  "is_raw_material": true,
  "is_active": true
}
```

---

## Relationships & Foreign Keys

### **Relationship Diagram**

```
┌─────────────┐
│   materials │
└──────┬──────┘
       │
       ├─ 1:N ─ bom_headers (material_id)
       │        ├─ 1:N → bom_components (component_id)
       │        ├─ 1:N → bom_revision_history
       │        └─ 1:N → bom_selection_variants
       │
       ├─ 1:N ─ bom_components (component_id)
       │
       └─ 1:N ─ bom_alternates & bom_substitutes

┌─────────────┐
│   users     │
└──────┬──────┘
       │
       ├─ 1:N ─ bom_headers.created_by
       ├─ 1:N ─ bom_headers.approved_by
       └─ 1:N ─ bom_revision_history.changed_by
```

### **Cascade Rules**

```
When a BOMHeader is deleted:
  └─ All BOMComponents deleted (cascade)
     └─ All BOMAlternates deleted (cascade)
     └─ All BOMSubstitutes deleted (cascade)
  └─ All BOMRevisionHistory records kept (audit trail)
  └─ All BOMSelectionVariants deleted (cascade)

When a Material is deleted:
  └─ ERROR - cannot delete (referenced by BOMs)
     Solution: Set is_active = False (soft delete)
```

---

## Backend API Endpoints

### **Root Path**: `/api/v1/`

### **Authentication Endpoints**

```http
POST /auth/login
├─ Request:
│  {
│    "email": "admin@test.com",
│    "password": "admin123"
│  }
├─ Response:
│  {
│    "access_token": "eyJhbGc...",
│    "token_type": "bearer",
│    "user_id": 1
│  }
└─ Status: 200 OK or 401 Unauthorized
```

### **Material Endpoints**

```http
GET /materials
├─ Query Params: skip, limit, is_active
├─ Response: [{id, code, name, category, base_cost, ...}]
└─ Status: 200 OK

GET /materials/{id}
├─ Response: {id, code, name, category, ...}
└─ Status: 200 OK or 404 Not Found

POST /materials
├─ Request: {code, name, category, base_uom, base_cost}
├─ Response: {id, code, name, ...}
└─ Status: 201 Created

PUT /materials/{id}
├─ Request: {name, description, base_cost}
├─ Response: {id, code, name, ...}
└─ Status: 200 OK
```

### **BOM Management Endpoints** ⭐ MAIN

#### **1. List BOMs**
```http
GET /bom
├─ Query Params:
│  ├─ material_id (optional)
│  ├─ status (optional) - "Draft", "Active", "Superseded"
│  ├─ bom_type (optional) - "Manufacturing", "Service", etc.
│  ├─ is_active (optional) - true/false
│  ├─ skip (default 0)
│  └─ limit (default 100)
├─ Response: [
│   {
│     "id": 10,
│     "bom_number": "BOM-TESTING",
│     "revision": "D",
│     "status": "Active",
│     "material": {"id": 1, "code": "MAT-001", "name": "..."},
│     "components": [...]
│   }
│ ]
└─ Status: 200 OK
```

#### **2. Get Single BOM with Components**
```http
GET /bom/{bom_id}
├─ Response: {
│   "id": 10,
│   "bom_number": "BOM-TESTING",
│   "revision": "D",
│   "bom_name": "Testing BOM",
│   "material_id": 1,
│   "status": "Active",
│   "components": [
│     {
│       "id": 1,
│       "component_id": 5,
│       "sequence": 10,
│       "quantity": 2.5,
│       "uom": "KG",
│       "unit_cost": 50,
│       "scrap_percent": 5,
│       "component": {"id": 5, "code": "MAT-005", "name": "..."}
│     }
│   ],
│   "material": {"id": 1, "code": "MAT-001", "name": "..."}
│ }
└─ Status: 200 OK or 404 Not Found
```

#### **3. Get BOM Tree (Hierarchical)**
```http
GET /bom/{bom_id}/tree
├─ Response: {
│   "id": 10,
│   "material_code": "MAT-001",
│   "material_name": "Main Product",
│   "quantity": 1,
│   "unit_cost": 100,
│   "extended_cost": 100,
│   "children": [
│     {
│       "material_code": "SUB-001",
│       "material_name": "Sub-assembly",
│       "quantity": 2,
│       "unit_cost": 50,
│       "extended_cost": 100,
│       "children": [...]
│     }
│   ]
│ }
└─ Status: 200 OK
└─ Note: Recursive structure for multi-level BOMs
```

#### **4. Add/Update/Delete Components** ⭐ CRITICAL
```http
POST /bom/{bom_id}/components
├─ Request: {
│   "components": [
│     {
│       "id": null,              // null = new, integer = update existing
│       "component_id": 5,       // Material ID to add
│       "sequence": 10,
│       "quantity": 2.5,
│       "uom": "KG",
│       "scrap_percent": 5,
│       "is_optional": false
│     }
│   ],
│   "change_description": "Added new component"
│ }
├─ Backend Flow:
│  ├─ Parse components array
│  ├─ Type conversions: int(), float(), bool()
│  ├─ Material validation: Check material exists
│  ├─ For each component:
│  │  ├─ If has ID → Update existing BOMComponent
│  │  └─ If no ID → Create new BOMComponent
│  ├─ Track which components are kept (kept_component_ids)
│  ├─ Delete components NOT in kept set
│  ├─ Flush all changes: db.flush()
│  ├─ Increment BOM revision: A → B, B → C
│  ├─ Commit: db.commit()
│  ├─ Create BOMRevisionHistory entry
│  └─ Return success response
├─ Response: {
│   "id": 10,
│   "revision": "B",
│   "status": "✅ Components updated and revision created",
│   "new_revision": "B"
│ }
└─ Status: 200 OK or 400 Bad Request or 500 Internal Error
```

#### **5. Get Revision History**
```http
GET /bom/{bom_id}/revisions
├─ Response: [
│   {
│     "id": 42,
│     "bom_id": 10,
│     "revision_number": "D",
│     "revision_date": "2024-03-19T14:45:30",
│     "change_description": "Component updates",
│     "reason_for_change": "Cost optimization",
│     "changed_by": 1,
│     "changes_summary": "Added 1 component"
│   }
│ ]
└─ Status: 200 OK
└─ Note: Sorted by revision_date descending (newest first)
```

#### **6. Get Characteristics (Selections)**
```http
GET /bom/{bom_id}/characteristics
├─ Response: {
│   "bom_id": 10,
│   "material_id": 1,
│   "selections": {
│     "size": "Large",
│     "color": "Black",
│     "handles": "Premium"
│   },
│   "variant_code": "VAR-STD",
│   "variant_name": "Standard Variant"
│ }
└─ Status: 200 OK or 404 Not Found
```

#### **7. Save Characteristics (Selections)**
```http
PUT /bom/{bom_id}/characteristics
├─ Request: {
│   "selections": {
│     "size": "Large",
│     "color": "Black",
│     "handles": "Premium"
│   }
│ }
├─ Response: {
│   "bom_id": 10,
│   "selections": {...},
│   "message": "Characteristics saved"
│ }
└─ Status: 200 OK
```

---

## Request & Response Flows

### **Flow 1: Add Component**

```
┌─────────────────────────────────────────┐
│   FRONTEND SENDS REQUEST                │
└─────────────────────────────────────────┘
POST /api/v1/bom/10/components
Authorization: Bearer eyJhbGc...
Content-Type: application/json

{
  "components": [
    {
      "component_id": 5,
      "quantity": 2.5,
      "uom": "KG",
      "scrap_percent": 5,
      "is_optional": false
    }
  ],
  "change_description": "Added new component"
}
        ↓
┌─────────────────────────────────────────┐
│   BACKEND PROCESSES                     │
│   File: endpoints/bom.py                │
│   Function: update_bom_components()     │
└─────────────────────────────────────────┘

1. Validate JWT token
   └─ Decode token
   └─ Extract user_id = 1

2. Get BOM from database
   db.query(BOMHeader).filter(BOMHeader.id == 10).first()
   └─ Result: BOMHeader(id=10, revision="A", material_id=1, ...)

3. Get existing components
   old_components = {c.id: c for c in bom.components}
   └─ {1: BOMComponent(...)}

4. Initialize tracking set
   kept_component_ids = set()

5. Process new components
   For component in [{"component_id": 5, "quantity": 2.5, ...}]:
     ├─ No "id" field → Create new component
     │
     ├─ Verify material exists:
     │  material = db.query(Material).filter(Material.id == 5).first()
     │  └─ Success: Material with ID 5 exists
     │
     ├─ Calculate sequence:
     │  next_seq = max(c.sequence for c in existing_comps) + 10
     │  └─ Result: 10 (first component)
     │
     ├─ Create BOMComponent object:
     │  new_comp = BOMComponent(
     │    bom_id=10,
     │    component_id=5,
     │    sequence=10,
     │    quantity=2.5,
     │    uom="KG",
     │    scrap_percent=5,
     │    yield_percent=100,
     │    is_optional=False,
     │    is_critical=False,
     │    is_phantom=False
     │  )
     │
     └─ Add to session:
        db.add(new_comp)

6. Check for deletions
   components_to_delete = []  # No old components removed

7. Commit changes
   db.flush()  # Save components to buffer
   print("✓ Components saved")

8. Update BOM revision
   next_revision = "B"  # A → B
   bom.revision = "B"
   db.commit()  # Write changes to database
   print("✓ BOM revision updated to B")

9. Create revision history
   service._create_revision_record(
     bom_id=10,
     revision="B",
     change_description="Added new component",
     created_by=1
   )
   
   Creates record:
   BOMRevisionHistory(
     bom_id=10,
     revision_number="B",
     change_description="Added new component",
     changed_by=1,
     revision_date=NOW()
   )
   
   db.commit()  # Save revision record

10. Refresh BOM
    db.refresh(bom)
    └─ Re-load from database

        ↓
┌─────────────────────────────────────────┐
│   BACKEND RETURNS RESPONSE              │
└─────────────────────────────────────────┘
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": 10,
  "revision": "B",
  "status": "✅ Components updated and revision created",
  "new_revision": "B"
}
        ↓
┌─────────────────────────────────────────┐
│   FRONTEND PROCESSES RESPONSE           │
└─────────────────────────────────────────┘

1. Component added successfully
   └─ Show alert: "✅ BOM updated and revision saved!"

2. Trigger refreshes:
   ├─ refreshBOMTree()
   │  └─ GET /api/v1/bom/10/tree
   │     └─ Fetch fresh tree data
   │        └─ setBomTree(newData)
   │           └─ BOMTreeRenderer re-renders
   │
   ├─ setRefreshKey(prev => prev + 1)
   │  └─ Triggers BOMRevisionHistory useEffect
   │     └─ GET /api/v1/bom/10/revisions
   │        └─ Fetch fresh history
   │           └─ Display new entry
   │
   └─ Reload bomDetails
      └─ GET /api/v1/bom/10
         └─ Fetch full BOM with components
            └─ setComponents(from response)
               └─ BOMEditor re-renders

3. User sees updates across all tabs
   ├─ Component Editor: Shows new component in table
   ├─ BOM Tree: Shows new component in hierarchy
   └─ Revision History: Shows new revision "B"
```

---

## Data Validation & Business Logic

### **Component Addition Validation**

```python
# 1. Type Conversions (REQUIRED)
component_id = int(comp_data.get("component_id"))
quantity = float(comp_data.get("quantity", 1))
scrap_percent = float(comp_data.get("scrap_percent", 0))
is_optional = bool(comp_data.get("is_optional", False))
uom = str(comp_data.get("uom", "PC"))

# 2. Material Existence Check (REQUIRED)
material = db.query(Material).filter(Material.id == component_id).first()
if not material:
    raise ValueError(f"Material ID {component_id} not found")

# 3. Sequence Calculation (SMART)
if bom.components and len(bom.components) > 0:
    next_seq = max((c.sequence or 0) for c in bom.components) + 10
else:
    next_seq = 10  # First component gets sequence 10

# 4. Required Fields (DEFAULTS SET)
yield_percent = 100      # Always 100% unless specified
is_critical = False      # Default not critical
is_phantom = False       # Default not phantom

# 5. Business Rules (ENFORCED)
├─ Quantity must be > 0
├─ Scrap % must be 0-100
├─ Sequence must be unique within BOM
├─ Component cannot be same as BOM material
└─ Maximum components per BOM: 1000
```

### **Component Deletion Logic**

```python
# Frontend sends: All KEPT components
# Backend must find: Components NOT in the list

kept_component_ids = set()

# Mark all kept components
for comp_data in new_components:
    if "id" in comp_data and comp_data["id"]:
        kept_component_ids.add(comp_data["id"])

# Find deleted components
old_components = {c.id: c for c in bom.components}
components_to_delete = [c for c in old_components.values() 
                        if c.id not in kept_component_ids]

# Delete them
for comp in components_to_delete:
    db.delete(comp)
```

### **Revision Increment Rules**

```python
# Current revision: A
next_revision = chr(ord("A") + 1)  # Result: B

# Current revision: Z
next_revision = chr(ord("Z") + 1)  # Result: [ (ASCII 91)
# This is why many systems use: A, B, C, ..., Z, AA, AB, ...

# Implementation:
if len(current_revision) == 1 and current_revision.isalpha():
    next_revision = chr(ord(current_revision) + 1)
elif "." in current_revision:
    # A.1 → A.2
    parts = current_revision.split(".")
    base = parts[0]
    sub = int(parts[1]) + 1
    next_revision = f"{base}.{sub}"
else:
    next_revision = chr(ord(current_revision) + 1)
```

---

## Error Handling & Transactions

### **Transaction Flow**

```
POST /bom/{id}/components
    ↓
try:
    session = get_db()
    service = BOMService(session)
    
    ├─ Process components
    ├─ db.flush()  ← Write to buffer (not disk)
    ├─ Update revision
    ├─ db.commit() ← Write to disk
    ├─ Create revision history
    └─ db.commit() ← Write to disk
    
    return success_response
    
except Exception as e:
    db.rollback()  ← Undo all changes!
    log_error(e)
    return error_response
```

### **Common Error Cases**

```
ERROR 1: Material Not Found
Request: {"component_id": 999}
Backend: Material ID 999 not found in database
Response: 404 Not Found
Message: "Material ID 999 not found"

ERROR 2: Invalid Type
Request: {"quantity": "abc"}
Backend: float("abc") fails
Response: 400 Bad Request
Message: "Quantity must be a number"

ERROR 3: Null BOM ID
Request: GET /bom/null
Backend: BOM not found
Response: 404 Not Found
Message: "BOM not found"

ERROR 4: Database Transaction Fails
Request: Add component
Backend: Other field constraint violation
Response: 500 Internal Server Error
Message: "Failed to save component"
Action: db.rollback() - all changes reversed
```

---

## Authentication & Security

### **JWT Token Flow**

```
1. USER LOGS IN
   POST /auth/login
   Email: admin@test.com
   Password: admin123
        ↓
2. BACKEND VALIDATES
   ├─ Query Users table
   ├─ Find email = "admin@test.com"
   ├─ Hash password with bcrypt
   ├─ Compare with stored hash
   └─ Match? → Continue : Return 401
        ↓
3. CREATE JWT TOKEN
   Payload = {
     "sub": "1",              // user_id
     "exp": 1711000000        // expiration (1 hour)
   }
   
   Signature = HMAC(
     base64(header) + "." + base64(payload),
     SECRET_KEY
   )
   
   Token = base64(header) + "." + base64(payload) + "." + signature
        ↓
4. RETURN TO FRONTEND
   {
     "access_token": "eyJhbGc...xyz",
     "token_type": "bearer"
   }
        ↓
5. FRONTEND STORES TOKEN
   localStorage.setItem("auth_token", token)
        ↓
6. EVERY REQUEST INCLUDES TOKEN
   Authorization: Bearer eyJhbGc...xyz
        ↓
7. BACKEND VALIDATES TOKEN
   ├─ Extract from Authorization header
   ├─ Decode using SECRET_KEY
   ├─ Check signature validity
   ├─ Check expiration
   ├─ Extract user_id = 1
   └─ Pass to endpoint as current_user: int = Depends(get_current_user)
```

### **Security Features**

✅ **Password Hashing**: Using bcrypt (not plaintext)
✅ **JWT Expiration**: Token expires in 1 hour (configurable)
✅ **Token Signing**: Uses SECRET_KEY (must be strong, 32+ characters)
✅ **Protected Routes**: All endpoints require valid token except /login
✅ **User ID Audit**: Every change tracked with changed_by = user_id
✅ **CORS**: Configured to allow only frontend origin
✅ **SQL Injection**: Using SQLAlchemy parameterized queries (safe)

### **Dependency Injection for Auth**

```python
# In endpoints, get current user like this:
@router.post("/{bom_id}/components")
def update_bom_components(
    bom_id: int,
    update_request: dict,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    # current_user = 1 (extracted from token)
    # Use in revision history:
    service._create_revision_record(
        bom_id=bom_id,
        revision=next_revision,
        change_description=change_description,
        created_by=current_user  ← Audit trail!
    )
```

---

## Performance Considerations

### **Database Indexes**

```sql
-- Indexed columns for fast queries:
bom_headers.bom_number          -- Unique, fast lookup
bom_headers.material_id         -- Foreign key, filter by material
bom_components.bom_id           -- Filter components by BOM
bom_components.component_id     -- Filter components by material
materials.code                  -- Unique material lookup
```

### **N+1 Query Problem (SOLVED)**

```python
# WRONG - N+1 queries:
boms = db.query(BOMHeader).all()
for bom in boms:
    print(bom.material.name)  # Extra query PER BOM!

# RIGHT - Eager loading:
boms = db.query(BOMHeader).options(
    joinedload(BOMHeader.material),
    joinedload(BOMHeader.components).joinedload(BOMComponent.component)
).all()
```

### **Cost Calculation Performance**

```
Tree building: O(n) where n = total components
Cost rollup: O(n) - single pass calculation
Database queries: O(1) with proper indexes
```

---

## Summary

```
DATABASE          ←  Persistent storage (SQLite)
    ↕
BACKEND           ←  FastAPI + SQLAlchemy ORM
    ↕
API ENDPOINTS     ←  RESTful HTTP endpoints
    ↕
FRONTEND          ←  React components
    ↕
USER INTERFACE    ←  Web browser
```

The system maintains **data integrity** through:
- ✅ Foreign key constraints
- ✅ Transaction rollback on error
- ✅ Audit trail (BOMRevisionHistory)
- ✅ User tracking (changed_by)
- ✅ Timestamp tracking (revision_date)

