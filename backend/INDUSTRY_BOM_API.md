# Industry-Grade BOM System - API Reference

## Overview
The BOM system now supports enterprise manufacturing features including:
- Hierarchical multi-level BOMs with unlimited nesting
- Cost rollup and explosion analysis
- Change order management with approval workflows
- Effectivity control (date-based activation)
- Alternate components and substitutes
- BOM revisions and versioning
- Where-used analysis
- Manufacturing parameters (scrap, yield, lead time)

---

## BOM Management

### Create BOM
```
POST /api/v1/bom/
{
  "finished_good_id": 1,
  "bom_name": "Canvas Bag Assembly v1.0",
  "description": "Main assembly for canvas bag product",
  "version": "1.0"
}
```

### Get BOM with Tree
```
GET /api/v1/bom/{bom_id}/tree
```
Returns hierarchical structure with all items.

### Update BOM Metadata
```
PUT /api/v1/bom/{bom_id}
{
  "bom_name": "Updated Name",
  "description": "Updated description",
  "status": "Active",
  "version": "1.1"
}
```

### Get All BOMs for Finished Good
```
GET /api/v1/bom/fg/{finished_good_id}/all
```

---

## Hierarchical Items

### Add Assembly (Container)
```
POST /api/v1/bom/{bom_id}/assembly
{
  "name": "Main Housing Assembly",
  "description": "Contains all straps and buckles",
  "parent_id": null,
  "quantity": 1,
  "is_critical": true,
  "notes": "Assembly must meet durability standards"
}
```

### Add Component (Material)
```
POST /api/v1/bom/{bom_id}/component
{
  "material_id": 5,
  "quantity": 2.5,
  "parent_id": 10,
  "uom": "METER",
  "scrap_percent": 5.0,
  "lead_time_days": 7,
  "component_type": "Purchased",
  "is_critical": false
}
```

### Update Item
```
PUT /api/v1/bom/item/{item_id}
{
  "quantity": 3.0,
  "scrap_percent": 7.5,
  "sequence": 2
}
```

### Delete Item (cascade)
```
DELETE /api/v1/bom/item/{item_id}
```

---

## Manufacturing Analysis

### Calculate BOM Cost (with scrap adjustment)
```
GET /api/v1/bom/{bom_id}/cost
```
Response:
```json
{
  "total_cost": 125.50,
  "bom_output_qty": 1.0,
  "cost_per_output": 125.50,
  "breakdown": [
    {
      "item_id": 1,
      "material_id": 5,
      "material_code": "FAB-001",
      "material_name": "Canvas Fabric",
      "qty": 2.625,
      "scrap_percent": 5,
      "unit_cost": 12.00,
      "extended_cost": 31.50
    }
  ]
}
```

### Explode BOM (show all components needed)
```
GET /api/v1/bom/{bom_id}/explosion?qty=100
```
Shows all leaf components needed for 100 units of finished good.

### Where-Used Analysis
```
GET /api/v1/bom/where-used/{material_id}
```
Shows all BOMs and assemblies where this material is used.

---

## Alternate Components

### Add Alternate Component Option
```
POST /api/v1/bom/item/{item_id}/alternate
{
  "material_id": 8,
  "priority": 2,
  "notes": "Use this if primary is unavailable",
  "approved_by": 5
}
```

### Get Alternates for Item
```
GET /api/v1/bom/item/{item_id}/alternates
```

---

## Substitutes (UOM Conversion)

### Add Substitute Component
```
POST /api/v1/bom/item/{item_id}/substitute
{
  "material_id": 9,
  "conversion_factor": 0.9,
  "notes": "Lighter weight alternative",
  "effective_from": "2024-06-01",
  "effective_to": null
}
```

---

## Change Order Management

### Create Change Order
```
POST /api/v1/bom/{bom_id}/change-order
{
  "change_number": "ECN-2024-0001",
  "description": "Reinforce bottom stitching",
  "reason": "Customer durability feedback",
  "requested_by": 5,
  "effective_date": "2024-07-01"
}
```

### Approve Change Order
```
POST /api/v1/bom/change-order/{change_id}/approve
{
  "approved_by": 3
}
```

### Implement Change Order
```
POST /api/v1/bom/change-order/{change_id}/implement
{
  "implemented_by": 5
}
```

---

## BOM Versioning & Revisions

### Create Revision
```
POST /api/v1/bom/{bom_id}/revision
{
  "revision": "B",
  "change_description": "Updated material specs",
  "item_changes": 3,
  "created_by": 5
}
```

### Get All Revisions
```
GET /api/v1/bom/{bom_id}/revisions
```

### Release Revision
```
POST /api/v1/bom/revision/{revision_id}/release
{
  "released_by": 3
}
```

---

## Effectivity Control

### Set BOM Effective Dates
```
PUT /api/v1/bom/{bom_id}/effectivity
{
  "effective_from": "2024-06-01",
  "effective_to": "2024-12-31"
}
```

---

## BOM Locking

### Lock BOM (prevent edits)
```
POST /api/v1/bom/{bom_id}/lock
```

### Unlock BOM
```
POST /api/v1/bom/{bom_id}/unlock
```

---

## BOM Schema

### BOMSimple (Header) Fields
```
id                    Integer  Primary Key
finished_good_id      Integer  FK to Material (Finished Good)
bom_name              String   BOM name/description
description           Text     Detailed description
version               String   Version number (1.0, 1.1, etc)
revision              String   Revision letter (A, B, C...)
status                String   Draft, Active, Discontinued, On-Hold
effective_from        Date     When BOM becomes effective
effective_to          Date     When BOM expires
is_active             Boolean  Soft delete flag
output_qty            Float    Quantity of FG produced
output_uom            String   Unit of Measure
process_scrap_percent Float    Overall scrap percentage
yield_percent         Float    Overall yield percentage
standard_cost         Float    Rolled-up BOM cost
setup_time_hours      Float    Production setup time
cycle_time_hours      Float    Cycle time per unit
drawing_number        String   Associated engineering drawing
drawing_revision      String   Drawing revision level
specification         String   Spec reference
process_notes         Text     Manufacturing process notes
change_order_id       Integer  Reference to change order
superseded_by_id      Integer  BOM ID that replaces this one
supersedes_id         Integer  BOM ID this replaces
is_primary            Boolean  Primary BOM for this FG
is_phantom            Boolean  Phantom assembly flag
requires_approval     Boolean  Approval required before release
is_locked             Boolean  Edit lock flag
created_at            DateTime  Creation timestamp
updated_at            DateTime  Last update timestamp
created_by            Integer   User ID who created
approved_by           Integer   User ID who approved
approved_at           DateTime  Approval timestamp
```

### BOMItem (Component/Assembly) Fields
```
id                    Integer    Primary Key
bom_id                Integer    FK to BOMSimple
parent_id             Integer    FK to BOMItem (hierarchy)
item_type             Enum       ASSEMBLY or COMPONENT
name                  String     Assembly name (if ASSEMBLY)
description           Text       Item description
material_id           Integer    FK to Material (if COMPONENT)
quantity              Float      Qty needed at this level
uom                   String     Unit of Measure
scrap_percent         Float      Scrap adjustment for this item
yield_percent         Float      Yield percentage
lead_time_days        Integer    Procurement lead time
find_number           String     Item identification number
reference_designator  String     Location/designation reference
is_critical           Boolean    Critical component flag
is_optional           Boolean    Optional component flag
is_phantom            Boolean    Phantom item (not physically present)
component_type        String     Purchased, Make, Configure
unit_cost             Float      Material cost
extended_cost         Float      quantity * unit_cost (calculated)
effective_from        Date       Item effective date
effective_to          Date       Item expiration date
serial_from           String     Serial range from
serial_to             String     Serial range to
engineering_notes     Text       Engineering notes
specification_notes   Text       Specification details
drawing_number        String     Item drawing reference
change_order_id       Integer    Associated change order
is_changed            Boolean    Was item recently changed
change_type           String     Added, Modified, Removed
created_at            DateTime   Creation timestamp
updated_at            DateTime   Last update timestamp
created_by            Integer    User ID who created
```

### Related Tables
- **bom_item_alternates** - Alternate component options with priority
- **bom_item_substitutes** - Substitute components with UOM conversion
- **bom_changes** - Change order tracking with status workflow
- **bom_revisions** - BOM revision history
- **bom_alternates** - Alternate BOMs for same finished good

---

## Manufacturing Parameters Explained

### Scrap Percent
Used to adjust quantities for wastage. A component with qty=100 and 5% scrap becomes 105 needed.

### Yield Percent
Used to adjust final quantities. 100% = perfect yield, 80% = 20% defect rate (need more input).

### Lead Time
Procurement or manufacturing lead time in days for scheduling/MRP systems.

### Component Type
- **Purchased**: Bought from vendors
- **Make**: Manufactured in-house
- **Configure**: Built-to-order variants

---

## Advanced Features

### Cost Rollup
Automatically calculates total BOM cost incorporating:
- Material costs from Material Master
- Scrap adjustments at each level
- Yield adjustments
- Extended costs per component

### BOM Explosion
Flattens hierarchical BOM to show all leaf components needed for a given quantity, useful for:
- MRP calculations
- Procurement planning
- Inventory requirements
- Cost analysis

### Where-Used Analysis
Reverse lookup showing all BOMs using a specific material. Critical for:
- Impact analysis when material is discontinued
- Change impact assessment
- Material substitution planning

### Change Control Workflow
1. Create change order (status: DRAFT)
2. Approval routing (status: PENDING_APPROVAL → APPROVED)
3. Implementation (status: IMPLEMENTED)
4. Automatic revision tracking

### Effectivity Control
Date-based or serial-number-based BOM activation/deactivation for:
- Phased rollouts
- Serial lot control
- Compliance/regulatory requirements
- Supplier changes

---

## Use Cases

### Cost Analysis
```javascript
// Get total cost for a BOM
const cost = await GetBOMCost(bom_id);
const unitCost = cost.cost_per_output;
```

### Production Planning
```javascript
// What do I need to manufacture 500 units?
const materials = await GetBOMExplosion(bom_id, 500);
// Returns list of materials with adjusted quantities
```

### Change Management
```javascript
// Process engineering change
const change = await CreateChangeOrder(bom_id, ecn_number);
await ApproveCh ange(change.id, manager_id);
```

### Multi-Level Assembly
```javascript
// Create complex hierarchy
const asm1 = await AddAssembly(bom_id, "Sub-Assembly A");
const comp1 = await AddComponent(bom_id, material_id, qty, asm1.id);
const comp2 = await AddComponent(bom_id, material_id2, qty2, asm1.id);
```

---

## Error Responses

### 404 Not Found
- BOM does not exist
- Material not found
- Item not found
- Change order not found

### 400 Bad Request
- Finished Good is not type "FG"
- Trying to add component to COMPONENT item (can only add to ASSEMBLY)
- Circular reference in hierarchy
- Invalid status transition

### 409 Conflict
- Duplicate change order number
- Trying to edit locked BOM

---

## Status Codes

| Code | Meaning |
|------|---------|
| 200 | Success (GET, PUT) |
| 201 | Created (POST) |
| 204 | No Content (DELETE) |
| 400 | Bad Request |
| 404 | Not Found |
| 409 | Conflict |
| 500 | Server Error |

---

## Summary

This industry-grade BOM system provides:
✓ Hierarchical multi-level support  
✓ Manufacturing cost analysis  
✓ Change control workflow  
✓ Effectivity management  
✓ Alternate/substitute components  
✓ Where-used reverse lookup  
✓ BOM explosion for planning  
✓ Revision control & history  
✓ Advanced scrap/yield handling  
✓ Enterprise-grade audit trail  

Ready for production manufacturing environments!
