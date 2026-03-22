# BOM Variant System - Architecture & Integration Guide

## Visual Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         BOM DETAILS PAGE                                │
│                     (Two-Column Responsive Layout)                      │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│  ┌──────────────────────────┐  ┌──────────────────────────────────────┐ │
│  │  LEFT SIDEBAR            │  │  RIGHT MAIN CONTENT                  │ │
│  │  (25% width)             │  │  (75% width)                         │ │
│  ├──────────────────────────┤  ├──────────────────────────────────────┤ │
│  │                          │  │                                      │ │
│  │  📦 BOM Types           │  │  [Tab Bar]                          │ │
│  │  ─────────────────      │  │  ┌──────┬──────┬───────┬────────┐  │ │
│  │                          │  │  │Edit  │Tree  │History│Costing │  │ │
│  │  ┌────────────────┐      │  │  └──────┴──────┴───────┴────────┘  │ │
│  │  │ Red Bag-Large  │      │  │                                      │ │
│  │  │ +2  -1  ~3     │      │  │  [Active Tab Content]              │ │
│  │  └────────────────┘ ◄───────┼──────────────────────────────────   │ │
│  │  Selected                  │                                      │ │
│  │                          │  │  [Tab 1: Editor]                   │ │
│  │  ┌────────────────┐      │  │  ┌────────────────────────────────┐│ │
│  │  │ Blue Bag-Small │      │  │  │ ✓ Variant Selected              ││ │
│  │  │ +0  -0  ~1     │      │  │  ├────────────────────────────────┤│ │
│  │  └────────────────┘      │  │  │ Characteristics Selector         ││ │
│  │                          │  │  ├────────────────────────────────┤│ │
│  │  ┌────────────────┐      │  │  │ BOM Component Editor           ││ │
│  │  │ Green Bag-Med  │      │  │  │ ┌──────────────────────────────┐││ │
│  │  │ Component_1   │      │  │  │ │ [Add] [Edit] [Remove]        │││ │
│  │  └────────────────┘      │  │  │ ├──────────────────────────────┤││ │
│  │                          │  │  │ │ Component List               │││ │
│  │  [↻ Create Type]         │  │  │ └──────────────────────────────┘││ │
│  │                          │  │  └────────────────────────────────┘│ │
│  │                          │  │                                      │ │
│  │                          │  │  [Tab 2: BOM Tree]                  │ │
│  │                          │  │  ┌────────────────────────────────┐ │ │
│  │                          │  │  │ Hierarchical BOM Tree           │ │
│  │                          │  │  │ ├─ Level 0: Red Bag            │ │
│  │                          │  │  │ │  ├─ Level 1: Component A      │ │
│  │                          │  │  │ │  └─ Level 1: Component B      │ │
│  │                          │  │  │ ├─ Total Cost: $XXX            │ │
│  │                          │  │  │ └─ Quantity: XXX units         │ │
│  │                          │  │  └────────────────────────────────┘ │ │
│  │                          │  │                                      │ │
│  │                          │  │  [Tab 3: Revision History]          │ │
│  │                          │  │  ┌────────────────────────────────┐ │ │
│  │                          │  │  │ Rev C - Component Update        │ │
│  │                          │  │  │ 🟢 +1  🔴 -0  🔵 ~1           │ │
│  │                          │  │  │                                │ │
│  │                          │  │  │ ↓ [Click to expand]           │ │
│  │                          │  │  │                                │ │
│  │                          │  │  │ ┌──────────────────────────┐  │ │
│  │                          │  │  │ │ What Changed             │  │ │
│  │                          │  │  │ ├──────────────────────────┤  │ │
│  │                          │  │  │ │ 🟢 Added: Cotton Cloth  │  │ │
│  │                          │  │  │ │    500m                 │  │ │
│  │                          │  │  │ │                         │  │ │
│  │                          │  │  │ │ 🔵 Modified: Zipper    │  │ │
│  │                          │  │  │ │    Qty: 5 → 8          │  │ │
│  │                          │  │  │ └──────────────────────────┘  │ │
│  │                          │  │  └────────────────────────────────┘ │ │
│  │                          │  │                                      │ │
│  └──────────────────────────┘  └──────────────────────────────────────┘ │
│                                                                           │
└─────────────────────────────────────────────────────────────────────────┘
```

## Component Interaction Flow

```
User Opens BOM Details Page
        ↓
┌─────────────────────────────────────┐
│ BOMDetails.jsx Loads                │
│ - Fetches BOM tree & details        │
│ - Initializes state (material_id)   │
└─────────────────────────────────────┘
        ↓
┌──────────────────────────────────────────────────────┐
│ Left Sidebar: BOMComponentTypeSelector               │
│ ┌─────────────────────────────────────────────────┐ │
│ │ loadVariants()                                  │ │
│ │   GET /bom-variants/{material_id}              │ │
│ │   → Returns: [variant1, variant2, variant3]    │ │
│ │                                                 │ │
│ │ ForEach variant:                                │ │
│ │   Display card with:                            │ │
│ │   - Variant name & code                         │ │
│ │   - Characteristic selections                   │ │
│ │   - Active status badge                         │ │
│ │   - Change summary (if available)               │ │
│ └─────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────┘
        ↓
User Selects Variant → onVariantSelected(variantId)
        ↓
┌──────────────────────────────────────────────────────┐
│ BOMDetails State Update                              │
│ - selectedVariantId = variantId                      │
│ - sessionStorage['selectedBOMVariantId'] = variantId │
│ - setRefreshKey(prev => prev + 1)                    │
│                                                      │
│ Effect: All tabs re-render with variant context     │
└──────────────────────────────────────────────────────┘
        ↓
    ┌───────────────────────┬────────────────────┐
    ↓                       ↓                    ↓
[Editor Tab]          [Tree Tab]        [History Tab]
    ↓                       ↓                    ↓
BOM Editor          BOM Tree Renderer   History Enhanced
    ↓                       ↓                    ↓
User Edits          Shows variant's     Shows variant's
Components          hierarchical        revision history
    ↓               components tree     with deltas
User Clicks         and costs           ↓
"Save Changes"      ↓               For each revision:
    ↓               Auto-expands    Calculate delta vs
POST Request        first levels    previous version
/bom/{id}/          of hierarchy    ↓
components:         ↓               Display:
{                   Total cost,     - Added comps (🟢)
  components:       quantity info   - Removed (🔴)
  [array],          shown at        - Modified (🔵)
  reason: "..."     bottom
}                   
    ↓
Backend Response:
{
  new_revision: "B",
  success: true
}
    ↓
Frontend:
1. Close modal/success
2. setVariantRefreshKey() → 
   Refresh variant list 
   to show new revision
3. setRefreshKey() → 
   Refresh editor with
   updated components
    ↓
BOMComponent Type Selector 
Re-renders:
- Selected variant now shows 
  new revision info
- Badge shows updated change
  counts: +2, -1, ~3
```

## State Management Snapshot

### Before Variant Selection
```javascript
{
  selectedVariantId: null,
  bomDetails: { id: 1, material_id: 100, revision: "A", components: [...] },
  activeTab: "editor",
  characteristics: {}
}
```

### After Selecting "Red Bag-Large" Variant
```javascript
{
  selectedVariantId: "variant_uuid_123",
  bomDetails: { id: 1, material_id: 100, revision: "B", components: [...] },
  activeTab: "editor",
  characteristics: { COLOR: "Red", SIZE: "Large" },
  variantRefreshKey: 1
}
```

### After Component Changes
```javascript
{
  selectedVariantId: "variant_uuid_123",
  bomDetails: { /* updated with new revision C */ },
  activeTab: "revisions",  // User switched to see history
  refreshKey: 2,           // Editor refreshed
  variantRefreshKey: 2     // Variant list refreshed
}
```

## Data Flow: Component Create → Revision

```
User Click "Save Components"
        ↓
BOMEditor.onComponentsChanged()
        ↓
bomService.updateBOMComponents()
        ↓
POST /bom/{bom_id}/components
{
  components: [
    { component_id: 1, qty: 5, scrap: 2 },
    { component_id: 2, qty: 10, scrap: 0 }
  ],
  change_description: "Component updates"
}
        ↓
Backend: BOMService.update()
        ↓
1. Validate components (hierarchy, circular deps)
2. Update BOMComponent records
3. Increment revision (A → B)
4. Calculate costs
5. Create BOMRevisionHistory record:
   {
     bom_id: 1,
     revision: "B",
     change_description: "Component updates",
     changes_summary: "Updated 2 components",
     created_by: "user_id",
     component_count: 2,
     total_cost: 250.00
   }
        ↓
Response:
{
  success: true,
  new_revision: "B",
  bom: { id: 1, revision: "B", ... }
}
        ↓
Frontend Handlers:
        ↓
┌─────────────────────────────────────────────┐
│ onComponentsChanged callback:                │
│ 1. Fetch updated BOM details                │
│ 2. setBomDetails(updated)                   │
│ 3. refreshBOMTree()                         │
│ 4. setVariantRefreshKey(++count)            │
│    → Triggers variant selector refresh      │
│    → Shows variant now has revision B       │
└─────────────────────────────────────────────┘
        ↓
BOMComponentTypeSelector Re-renders:
        ↓
Selected variant card now shows:
┌──────────────────────────┐
│ Red Bag-Large            │
│ Revision: B (new!)       │
│ 🟢 +1  🔴 -0  🔵 +1     │
│ Cotton Fabric (added)    │
│ Seam Thread (modified)   │
└──────────────────────────┘
```

## Revision History Delta Calculation

```
loadRevisions() called
        ↓
GET /bom/{bom_id}/revisions
        ↓
Revisions array returned:
[
  { revision: "C", ... },
  { revision: "B", ... },
  { revision: "A", ... }
]
        ↓
loadRevisionDeltas(history)
        ↓
For i = 0 to (history.length-2):
    compare(history[i], history[i+1])
    
    Compare Rev C vs Rev B:
        POST /bom/{bom_id}/compare-revisions
        {
          revision1: "C",
          revision2: "B"
        }
        ↓
        Returns:
        {
          added_components: [
            { component_name: "Cotton", qty: 500, uom: "m" }
          ],
          removed_components: [],
          modified_components: [
            {
              component_name: "Zipper",
              changes: [
                { field: "quantity", old_value: "5", new_value: "8" },
                { field: "scrap_percent", old_value: "2", new_value: "1" }
              ]
            }
          ]
        }
        ↓
        Store in: revisionDeltas["C"] = comparison_result
        ↓
    Compare Rev B vs Rev A: ...
    Compare Rev A vs None: (skip)
        ↓
setRevisionDeltas(deltas)
        ↓
Revisions display with cached deltas
User clicks expand on Rev C:
    ↓
    <div>
      What Changed in This Version
      ├─ 🟢 Added: Cotton (500m)
      └─ 🔵 Modified: Zipper (Qty: 5→8)
    </div>
```

## UI Component Hierarchy

```
BOMDetails
├── Header Area
│   ├── Back Button
│   ├── Title with Material Name & Code
│   ├── Rev Badge
│   └── Cost Simulation Button
│
├── Main Grid (1 col mobile, 4 cols desktop)
│   ├── Column 1 (lg:col-span-1)
│   │   └── BOMComponentTypeSelector
│   │       ├── Load Button
│   │       ├── Variant Cards Grid
│   │       │   ├── Card 1 (Red Bag-Large)
│   │       │   │   ├── Name
│   │       │   │   ├── Code
│   │       │   │   ├── Characteristics
│   │       │   │   ├── Status Badge
│   │       │   │   └── Change Count Badges
│   │       │   └── Card 2, 3, ...
│   │       ├── Empty State or Card List
│   │       └── Create Modal (conditionally rendered)
│   │           ├── Characteristic Selectors
│   │           ├── Name Input
│   │           ├── Code Input
│   │           ├── Description Input
│   │           └── Submit Button
│   │
│   └── Column 2-4 (lg:col-span-3)
│       ├── Tab Bar
│       │   ├── Edi Editor Tab
│       │   ├── Tree Tab
│       │   ├── Revisions Tab
│       │   └── Costing Tab
│       │
│       ├── Editor Tab Content
│       │   ├── Variant Selected Banner
│       │   ├── CharacteristicsSelector
│       │   └── BOMEditor
│       │       ├── Add Component Modal
│       │       ├── Edit Component Modal
│       │       └── Component Table
│       │           ├── Delete Button per row
│       │           └── Edit Button per row
│       │
│       ├── Tree Tab Content
│       │   ├── CharacteristicsDisplay
│       │   ├── BOMTreeRenderer
│       │   │   └── Recursive BOM Nodes
│       │   └── Cost Summary Card
│       │
│       ├── Revision History Tab Content
│       │   └── BOMRevisionHistoryEnhanced
│       │       ├── Refresh Button
│       │       ├── Revisions List
│       │       │   └── Revision Card (per revision)
│       │       │       ├── Header (always visible)
│       │       │       │   ├── Expand/Collapse
│       │       │       │   ├── Rev Badge
│       │       │       │   ├── Description
│       │       │       │   ├── Date
│       │       │       │   ├── Change Counts 🟢🔴🔵
│       │       │       │   ├── Author
│       │       │       │   └── Current Badge
│       │       │       │
│       │       │       └── Expanded Details
│       │       │           ├── Change View
│       │       │           │   ├── Added Comps
│       │       │           │   ├── Removed Comps
│       │       │           │   └── Modified Comps
│       │       │           ├── Stats (Comp Count, Cost, Scrap %)
│       │       │           ├── Notes
│       │       │           └── Action Buttons
│       │       │
│       │       └── Empty State (no revisions)
│       │
│       └── Costing Tab Content
│           └── Cost Analysis Cards
│
└── Cost Simulation Drawer (modal)
    └── Simulation Form & Results
```

## Event Flow Sequence

```
TIMELINE: User Creates Variant & Edits Components
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

T=0s    User clicks "Create Type" in left sidebar
        ↓
T=0.5s  Modal opens, user selects characteristics
        ↓
T=3s    User clicks "Create Type" button
        ↓      [API Request]
        │      POST /bom-variants/ + characteristics selections
        ├─→    Backend creates BOMSelectionVariant record
        │      Generates auto variant code
        │      Response: { success: true, variant_id: "123" }
        ↓
T=4s    Modal closes, BOMComponentTypeSelector.loadVariants()
        ↓      [API Request]
        │      GET /bom-variants/{material_id}
        ├─→    Returns all variants including new one
        │      variant { id: "123", code: "VAR-...", name: "...", ... }
        ↓
T=5s    New variant appears in left sidebar cards
        User clicks the new variant card
        ↓
T=6s    onVariantSelected("123") fired
        ├─→    setSelectedVariantId("123")
        ├─→    sessionStorage['selectedBOMVariantId'] = "123"
        └─→    setRefreshKey(prev => prev + 1)
        ↓
T=7s    Effect triggered by refreshKey
        ├─→    BOMEditor re-renders with variant context
        ├─→    BOMEditor shows empty components list
        └─→    User can now add components to variant
        ↓
T=10s   User adds first component (quantity: 5, scrap: 2%)
        User adds second component (quantity: 10, scrap: 0%)
        ↓
T=15s   User clicks "Save Changes"
        ↓      [API Request]
        │      POST /bom/{bom_id}/components
        │      { components: [...], change_description: "..." }
        ├─→    Backend updates components
        ├─→    Creates BOMRevisionHistory (Rev A → B)
        │      Records changes_summary: "Added 2 components"
        │      Response: { success: true, new_revision: "B" }
        ↓
T=16s   onComponentsChanged() callback triggered
        ├─→    Fetch updated BOMDetails
        ├─→    setBomDetails(updated) → Rev now shows "B"
        ├─→    refreshBOMTree() → Components now show in tree
        └─→    setVariantRefreshKey(prev => prev + 1)
        ↓
T=17-18s BOMComponentTypeSelector re-renders
        ├─→    loadVariants() + loadRevisionDeltas()
        ├─→    Variant card now shows:
        │       ├─ Rev B status
        │       ├─ 🟢 +2 (added components)
        │       └─ Change badges displayed
        └─→    Revision deltas cached
        ↓
T=20s   User clicks "Revision History" tab
        ↓
T=21s   BOMRevisionHistoryEnhanced renders
        ├─→    Shows Rev B at top with expanded view
        ├─→    "What Changed" section visible
        ├─→    Shows: ✓ Added Components (2)
        │         - Component 1: quantity, UOM
        │         - Component 2: quantity, UOM
        └─→    User can see all changes immediately
```

---

**This architecture ensures:**
1. ✅ Clean separation of concerns (variant selection vs component editing)
2. ✅ Responsive state management (changes flow through useEffect hooks)
3. ✅ Automatic revision tracking (backend creates on component save)
4. ✅ Delta visibility (changes are prominent and color-coded)
5. ✅ Performance (no unnecessary re-renders, cached deltas)
