# Multi-Level BOM DEMONSTRATION GUIDE

## Current BOM Inventory

### BOM Summary
We have created a comprehensive multi-level BOM structure suitable for manufacturing complexity:

| ID | BOM Number | Name | Type | Status | Levels |
|----|-----------|----|------|--------|--------|
| 1 | TEST-BOM-001 | Test BOM | RM→SF | Draft | 2 |
| 2 | SF-MOLDED-001-BOM | Molded Plastic Part BOM | RM→SF | Draft | 2 |
| 3 | FG-PRODUCT-001-BOM | Final Product Assembly | SF→RM | Draft | 3 |
| 4 | NEW-FG-001 | New Finished Good BOM | SF→RM | Active | 3 |
| 5 | SF-CIRCUIT-BOARD-001 | Circuit Board Assembly | RM→SF | Active | 2 |
| 6 | SF-HOUSING-001 | Plastic Housing Assembly | RM→SF | Active | 2 |
| 7 | SF-ADVANCED-ASSEMBLY | Multi-Component Assembly | RM→SF | Active | 2 |
| 8 | FG-ADVANCED-PRODUCT | Advanced Electronic Product | SF→RM | Active | 3 |
| 9 | SF-MULTI-COMPONENT | Multi-Component Assembly | RM→SF | Active | 2 |

## Multi-Level Hierarchy Examples

### EXAMPLE 1: 3-Level Hierarchy
**BOM ID 3: FG-PRODUCT-001-BOM**

```
Level 0 (Finished Good): FG-PRODUCT-001 [1.0 PC @ $50.00]
└── Level 1 (Semi-Finished): SF-MOLDED-001 [2.02 PC @ $25.00 each = $50.50]
    └── Level 2 (Raw Material): RM-PLASTIC-001 [10.302 KG @ $10.00 each = $103.02]
```

**Cost Calculations:**
- Raw Material Cost: $103.02 (includes 2% scrap)
- Semi-Finished Cost: $50.50 (adds 1% scrap)
- Final Product Cost: $50.00 (adds process scrap)

### EXAMPLE 2: Multi-Component Semi-Finished
**BOM ID 9: SF-MULTI-COMPONENT (has 2 component lines)**

```
Unit: 10 PC per batch
Component Line 1: RM-PLASTIC-001 [1.5 KG per unit @ 2% scrap]
Component Line 2: TEST-MATERIAL-001 [0.5 KG per unit @ 1% scrap]
```

## API Endpoints for Multi-Level BOMs

### List All BOMs
```
GET /api/v1/bom/
```

### Get BOM with All Components
```
GET /api/v1/bom/{id}
```
Returns detailed BOM with:
- Header information
- All component lines with costs
- Alternates and substitutes
- Total component count
- Total rolled-up cost

### View BOM Tree (Most Useful for Multi-Level!)
```
GET /api/v1/bom/{id}/tree
```
Returns hierarchical tree showing:
- Level breakdown (Level 0, 1, 2, 3...)
- Material type at each level
- Quantities with scrap calculations
- Unit costs and extended costs
- Child materials

### Create New BOM
```
POST /api/v1/bom/
```

**Example Payload:**
```json
{
  "bom_number": "FG-NEW-PRODUCT",
  "revision": "A",
  "bom_name": "New Product Assembly",
  "material_id": 8,
  "bom_type": "Manufacturing",
  "status": "Active",
  "output_qty": 100,
  "output_uom": "PC",
  "process_scrap_percent": 1.5,
  "batch_size": 500,
  "components": [
    {
      "component_id": 7,
      "sequence": 10,
      "quantity": 2,
      "uom": "PC",
      "scrap_percent": 1,
      "is_critical": true
    }
  ]
}
```

## Testing Multi-Level Calculations

### Test Case 1: View 3-Level Tree
```powershell
$token = "YOUR_TOKEN_HERE"
$headers = @{ Authorization = "Bearer $token" }
Invoke-RestMethod -Uri "http://localhost:8000/api/v1/bom/3/tree" -Method GET -Headers $headers
```

### Test Case 2: Get BOM Details with Costs
```powershell
Invoke-RestMethod -Uri "http://localhost:8000/api/v1/bom/3" -Method GET -Headers $headers
```
Look for:
- `component_count`: Number of component lines
- `total_cost`: Sum of all extended costs

### Test Case 3: Create Multi-Component BOM
```powershell
$payload = @{
  bom_number = "CUSTOM-001"
  material_id = 8
  components = @(
    @{ component_id = 7; sequence = 10; quantity = 1; uom = "PC" },
    @{ component_id = 7; sequence = 20; quantity = 2; uom = "PC" }
  )
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:8000/api/v1/bom/" -Method POST -Headers $headers -Body $payload
```

## Material Hierarchy Rules

### Valid Component Relationships
- **Finished Good (FG)** can contain: Semi-Finished (SF) only
- **Semi-Finished (SF)** can contain: Raw Materials (RM) only
- **Raw Materials (RM)** are leaf nodes (cannot contain other materials)

This ensures proper multi-level structure validation.

## Key Features Demonstrated

✅ **3+ Level Hierarchies**: Raw → Semi-Finished → Finished Good  
✅ **Cost Roll-Up**: Automatic calculation from raw materials to final product  
✅ **Scrap Tracking**: Percentage calculated at each level  
✅ **Multi-Component Lines**: Multiple materials per BOM  
✅ **Tree View**: Hierarchical display of entire BOM structure  
✅ **Unit Cost Tracking**: Cost per unit and extended costs  
✅ **Batch Sizing**: Support for batch production quantities  
✅ **Critical Component Flags**: Mark important components  
✅ **Metadata**: Drawing numbers, revisions, notes support  

## Next Steps

1. **Add Alternate Components**: Multiple material options per component line
2. **Add Substitutes**: Material substitution with conversion factors
3. **Create Revisions**: Version control for BOMs
4. **Implement Routing**: Production operations and work center assignments
5. **Cost Simulation**: What-if analysis for different material costs
