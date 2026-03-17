# 🏗️ System Architecture & Data Models

## Complete System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         FRONTEND (React)                              │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ┌──────────────────────────┐    ┌──────────────────────────┐       │
│  │ CharacteristicsManager   │    │ BOMVersionManager        │       │
│  │ ═══════════════════════  │    │ ══════════════════════  │       │
│  │ • Create Characteristics │    │ • Create Versions       │       │
│  │ • Add Values            │    │ • Modify Components     │       │
│  │ • Assign to Products    │    │ • View History          │       │
│  │ • Create Configs        │    │ • Compare Versions      │       │
│  └──────────────────────────┘    │ • Rollback              │       │
│           ▲                        └──────────────────────────┘       │
│           │ HTTP Calls                      ▲                        │
│           └────────┬────────────────────────┘                        │
│                    │ REST API                                        │
│                    ▼                                                  │
├─────────────────────────────────────────────────────────────────────┤
│                      API Layer (FastAPI)                              │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  POST /config/characteristics/           (Create characteristic)    │
│  GET  /config/characteristics/           (List characteristics)     │
│  POST /config/characteristics/{id}/values (Add values)              │
│  POST /config/product-characteristics/   (Assign to product)        │
│  POST /config/super-bom/                 (Create Super BOM)        │
│  POST /config/configurations/            (Create configuration)     │
│  POST /config/configuration-bom/generate (Generate BOM)             │
│  POST /bom/{id}/create-version          (Create version)            │
│  POST /bom/{id}/modify-components       (Modify components)         │
│  GET  /bom/{id}/revision-history        (Get history)               │
│  POST /bom/{id}/compare-revisions       (Compare versions)          │
│  POST /bom/{id}/rollback-to-revision    (Rollback)                  │
│                                                                       │
├─────────────────────────────────────────────────────────────────────┤
│                    Service Layer (Business Logic)                     │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  BOMService                                                           │
│  ├── create_new_version()         Create version clone              │
│  ├── get_bom_revisions()          Get all revisions                 │
│  ├── get_revision_history()       Get change history               │
│  ├── compare_versions()           Compare two versions             │
│  ├── rollback_to_version()        Revert to previous               │
│  ├── _get_next_revision()         Auto revision numbering          │
│  └── _create_revision_record()    Record changes                   │
│                                                                       │
├─────────────────────────────────────────────────────────────────────┤
│                      Database Layer (SQLAlchemy)                      │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                    Core Tables                               │   │
│  ├──────────────────────────────────────────────────────────────┤   │
│  │                                                              │   │
│  │  materials                      characteristics_values       │   │
│  │  ├─ id                          ├─ id                        │   │
│  │  ├─ code                        ├─ char_id   ┐              │   │
│  │  ├─ name                        ├─ value_code              │   │
│  │  ├─ material_type               ├─ numeric_value            │   │
│  │  ├─ is_configurable ──────┐     ├─ sort_order │              │   │
│  │  └─ ...                   │     └─ ...        │              │   │
│  │                           │                    │              │   │
│  │  characteristics           │     product_characteristics     │   │
│  │  ├─ id                     │     ├─ id        │              │   │
│  │  ├─ char_code             │     ├─ product_id┼──────┐       │   │
│  │  ├─ char_name             └────▶├─ char_id   │      │       │   │
│  │  ├─ data_type                   ├─ required  │      │       │   │
│  │  ├─ unit                        └─ sequence  │      │       │   │
│  │  └─ ...                                      │      │       │   │
│  │                                              │      │       │   │
│  │  bom_headers                super_boms       │      │       │   │
│  │  ├─ id            ┐         ├─ id            │      │       │   │
│  │  ├─ bom_number    │         ├─ product_id ◀─┤      │       │   │
│  │  ├─ revision      │         ├─ super_bom_number     │       │   │
│  │  ├─ material_id ◀─┤         ├─ components           │       │   │
│  │  ├─ status        │         └─ ...                  │       │   │
│  │  ├─ components ────┼────┐                          │       │   │
│  │  └─ ...            │    │    bom_configurations     │       │   │
│  │                    │    │    ├─ id                  │       │   │
│  │  bom_components    │    │    ├─ product_id ◀───────┘       │   │
│  │  ├─ id             │    │    ├─ configuration_code         │   │
│  │  ├─ bom_id ◀──────┘    │    ├─ configuration_data (JSON)   │   │
│  │  ├─ component_id       │    └─ ...                         │   │
│  │  ├─ quantity           │                                    │   │
│  │  ├─ scrap_percent      │    configuration_boms              │   │
│  │  └─ ...                └────├─ id                          │   │
│  │                             ├─ configuration_id    ┐       │   │
│  │  bom_revision_history       ├─ super_bom_id      │       │   │
│  │  ├─ id                      ├─ status            │       │   │
│  │  ├─ bom_id ◀──┐             └─ components ┐       │       │   │
│  │  ├─ revision_number  │                    │       │       │   │
│  │  ├─ change_description   │    configuration_bom_components  │   │
│  │  ├─ reason_for_change     │    ├─ id       │       │       │   │
│  │  ├─ changed_by        │    ├─ config_bom_id ◀┤       │       │   │
│  │  ├─ changes_summary    │    ├─ material_id     │       │   │
│  │  └─ revision_date (timestamp)  ├─ quantity     │       │   │
│  │                             └─ cost         │       │   │
│  │   [All changes recorded with  │                       │   │
│  │    immutable audit trail]     └─ ...                      │   │
│  │                                                              │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                       │
│  All tables support:                                                  │
│  ✓ Timestamps (created_at, updated_at)                              │
│  ✓ Audit trail (created_by, changed_by)                             │
│  ✓ Status tracking (active/inactive, draft/approved)                │
│  ✓ Soft deletes (is_active flagging)                                │
│                                                                       │
└─────────────────────────────────────────────────────────────────────┘
```

## 📊 Data Relationships

```
Material (Finished Good)
    │
    ├─► is_configurable = true
    │
    ├─► has many Characteristics (many:many via product_characteristics)
    │   │
    │   ├─► ENGINE_TYPE
    │   │   ├─ PETROL
    │   │   ├─ DIESEL
    │   │   └─ HYBRID
    │   │
    │   ├─► COLOR
    │   │   ├─ RED
    │   │   ├─ BLUE
    │   │   └─ BLACK
    │   │
    │   └─► TRANSMISSION
    │       ├─ MANUAL
    │       └─ AUTOMATIC
    │
    ├─► BOM Headers (multiple versions)
    │   │
    │   ├─► Version A (original)
    │   │   ├─ Components
    │   │   ├─ Status: Draft
    │   │   └─ Revision History Entry
    │   │
    │   ├─► Version B (cloned from A, modified)
    │   │   ├─ Components (qty changed)
    │   │   ├─ Status: Draft
    │   │   └─ Revision History Entries × 2
    │   │
    │   └─► Version C (rollback from B to A)
    │       ├─ Components (from A)
    │       ├─ Status: Draft
    │       └─ Revision History Entry (rollback)
    │
    ├─► Super BOM (template)
    │   │
    │   └─► Components with rules
    │       ├─ PETROL_ENGINE (if ENGINE_TYPE='PETROL')
    │       ├─ DIESEL_ENGINE (if ENGINE_TYPE='DIESEL')
    │       ├─ RED_PAINT (if COLOR='RED')
    │       └─ TRANSMISSION_MANUAL (if TRANSMISSION='MANUAL')
    │
    └─► Configurations
        │
        ├─► CONFIG-RED-PETROL-MANUAL
        │   └─ Data: {ENGINE_TYPE: PETROL, COLOR: RED, TRANSMISSION: MANUAL}
        │
        ├─► CONFIG-BLUE-DIESEL-AUTO
        │   └─ Data: {ENGINE_TYPE: DIESEL, COLOR: BLUE, TRANSMISSION: AUTO}
        │
        └─► Generated BOMs from configurations
            ├─ Only matching components included
            ├─ Costs calculated
            └─ Linked back to configuration
```

## 🔄 Version Management Flow

```
┌─────────────────┐
│  BOM Version A  │ (Original)
│  ─────────────  │
│  Comp 1: Qty=2  │
│  Comp 2: Qty=1  │
│  Comp 3: Qty=3  │
│  Scrap %: 5     │
│  Status: Draft  │
└────────┬────────┘
         │
         │ [Analyze, then Create Version]
         │
         ▼
┌──────────────────────────────────┐
│  POST /create-version            │
│  ─ Create new version            │
│  ─ Clone all components          │
│  ─ Status: Draft (editable)      │
│  ─ Add to revision history       │
└────────┬─────────────────────────┘
         │
         ▼
┌─────────────────┐
│  BOM Version B  │ (Clone of A)
│  ─────────────  │
│  Comp 1: Qty=2  │
│  Comp 2: Qty=1  │
│  Comp 3: Qty=3  │
│  Scrap %: 5     │
│  Status: Draft  │
└────────┬────────┘
         │
         │ [Edit Components]
         │
         ▼
┌────────────────────────────────────────┐
│  POST /modify-components               │
│  ─ Add/Update/Delete components        │
│  ─ Track each change                   │
│  ─ Update revision history             │
│  ─ Recalculate costs                   │
└────────┬───────────────────────────────┘
         │
         ▼
┌─────────────────────┐
│  BOM Version B      │ (Modified)
│  ───────────────    │
│  Comp 1: Qty=3 ✓    │ (Updated)
│  Comp 2: Qty=2 ✓    │ (Updated)
│  Comp 3: Qty=3      │ (Unchanged)
│  Comp 4: Qty=1 ✓    │ (Added)
│  Scrap %: 6 ✓       │ (Updated)
│  Status: Draft      │
└────────┬────────────┘
         │
         │ [Compare with A]
         │
         ▼
┌──────────────────────────────┐
│  POST /compare-revisions     │
│  ─ Added: Comp 4            │
│  ─ Modified: Comp 1, 2, %   │
│  ─ Unchanged: Comp 3        │
│  ─ Cost change: -$50        │
└──────────────────────────────┘
         │
         │ [Issues Found]
         │
         ▼
┌────────────────────────────────┐
│  POST /rollback-to-revision    │
│  ─ Create new version from A   │
│  ─ Keep A and B                │
│  ─ Create C with A's data      │
│  ─ Status: Draft (editable)    │
└────────┬───────────────────────┘
         │
         ▼
┌─────────────────┐
│  BOM Version C  │ (From A)
│  ─────────────  │
│  Comp 1: Qty=2  │
│  Comp 2: Qty=1  │
│  Comp 3: Qty=3  │
│  Scrap %: 5     │
│  Status: Draft  │
│                 │
│  (Ready for     │
│   new edits)    │
└─────────────────┘

Revision History Log:
├─ [T1] Version A created
├─ [T2] Version B created from A
├─ [T3] Comp 1 qty: 2→3
├─ [T4] Comp 2 qty: 1→2
├─ [T5] Comp 4 added
├─ [T6] Scrap %: 5→6
├─ [T7] Compare A vs B: 4 changes
└─ [T8] Rollback from B to A, created Version C
```

## 🎯 Characteristic-Based Configuration Flow

```
Product: CAR_MODEL_X
├─ is_configurable: true
├─ Characteristics:
│  ├─ ENGINE_TYPE (PETROL, DIESEL, HYBRID)
│  ├─ COLOR (RED, BLUE, BLACK)
│  └─ TRANSMISSION (MANUAL, AUTOMATIC)
│
├─ Super BOM (Template)
│  ├─ Component 1: PETROL_ENGINE
│  │  └─ Rule: ENGINE_TYPE = 'PETROL'
│  │
│  ├─ Component 2: DIESEL_ENGINE
│  │  └─ Rule: ENGINE_TYPE = 'DIESEL'
│  │
│  ├─ Component 3: RED_PAINT
│  │  └─ Rule: COLOR = 'RED'
│  │
│  ├─ Component 4: MANUAL_TRANS
│  │  └─ Rule: TRANSMISSION = 'MANUAL'
│  │
│  └─ Component 5: AUTO_TRANS
│     └─ Rule: TRANSMISSION = 'AUTOMATIC'
│
├─ Configuration: CONFIG-001
│  └─ Data: {ENGINE_TYPE: PETROL, COLOR: RED, TRANSMISSION: MANUAL}
│
├─ Generated BOM
│  ├─ Rules evaluated:
│  │  ├─ PETROL_ENGINE: PETROL='PETROL' ✓ INCLUDED
│  │  ├─ DIESEL_ENGINE: DIESEL='PETROL' ✗ SKIPPED
│  │  ├─ RED_PAINT: RED='RED' ✓ INCLUDED
│  │  ├─ MANUAL_TRANS: MANUAL='MANUAL' ✓ INCLUDED
│  │  └─ AUTO_TRANS: AUTOMATIC='MANUAL' ✗ SKIPPED
│  │
│  └─ Final BOM Components:
│     ├─ PETROL_ENGINE (Qty: 1)
│     ├─ RED_PAINT (Qty: 10)
│     └─ MANUAL_TRANS (Qty: 1)
│
└─ Cost Calculation:
   ├─ PETROL_ENGINE: $1,500
   ├─ RED_PAINT: $200
   ├─ MANUAL_TRANS: $800
   └─ Total: $2,500
```

## 🔐 Audit Trail Example

```
BOM: BOM-001
Revision History Timeline:

[2026-03-17 09:00:00] User: John
├─ Action: Create BOM
├─ Revision: A
├─ Status: Draft
├─ Changes: Initial creation with 5 components
└─ Reason: New product development

[2026-03-17 10:30:00] User: Sarah
├─ Action: Create Version B
├─ Revision: B
├─ Status: Draft
├─ Changes: Cloned from revision A
└─ Reason: Supplier optimization iteration

[2026-03-17 11:00:00] User: Sarah
├─ Action: Modify Components
├─ Revision: B
├─ Changes: 
│  ├─ Component 1 Qty: 2→3
│  ├─ Component 2 Qty: 1→1 (unchanged)
│  ├─ Removed Component 4
│  └─ Added Component 6
└─ Reason: Cost reduction

[2026-03-17 14:00:00] User: John
├─ Action: Compare Revisions
├─ From: A, To: B
├─ Results:
│  ├─ Added: 1 component
│  ├─ Removed: 1 component
│  ├─ Modified: 1 component
│  └─ Cost Change: -$250
└─ Status: Requires review

[2026-03-17 15:30:00] User: John
├─ Action: Rollback to Revision A
├─ New Revision: C
├─ Status: Draft
├─ Reason: Compatibility issues found in revision B
└─ Next Steps: Modify with different approach

All changes are:
✓ Immutable (cannot be deleted)
✓ Traceable (user and timestamp)
✓ Justified (reason for change)
✓ Comparable (before/after values)
```

---

This architecture ensures:
- **Scalability**: All relationships properly indexed
- **Auditability**: Complete change tracking
- **Flexibility**: Support for multiple variants
- **Integrity**: Foreign key constraints
- **Performance**: Optimized queries
- **Reliability**: ACID compliance via SQLAlchemy
