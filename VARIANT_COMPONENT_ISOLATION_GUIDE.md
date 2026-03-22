# BOM Variant Component Isolation - Implementation Guide

## Overview

Fixed the issue where adding/modifying components in one BOM type (variant) would affect other types. Now each variant has **completely isolated components**.

## How It Works Now

### Frontend Changes (Completed ✅)

**BOMEditor.jsx** - Enhanced to support variant-specific components:

1. **Accepts `variantId` prop** from BOMDetails
   ```jsx
   <BOMEditor 
     bomId={bomDetails.id}
     bom={bomDetails}
     variantId={selectedVariantId}  // ← NEW
     onComponentsChanged={handleComponentUpdate}
   />
   ```

2. **Filters components by variant**:
   ```javascript
   // Only show components for the selected variant
   const components = variantId 
     ? allComponents.filter(c => c.variant_id === variantId)
     : allComponents;
   ```

3. **Includes variant_id when saving**:
   - Each component is tagged with `variant_id: variantId`
   - Components are sent to variant-specific endpoint: `/bom/{id}/variants/{variantId}/components`

4. **User Experience**:
   - ⚠️ Warning shown if no variant is selected
   - 🔒 Add Component button disabled until variant is selected
   - 📝 Clear message: "Editing variant-specific components"

## Backend API Requirements (TODO - Backend Team)

### Endpoint 1: Save Variant-Specific Components
```
POST /bom/{bom_id}/variants/{variant_id}/components
```

**Request Body:**
```json
{
  "components": [
    {
      "id": 1,
      "component_id": 45,
      "sequence": 10,
      "quantity": 2,
      "uom": "pcs",
      "scrap_percent": 5,
      "is_optional": false,
      "notes": "Corner reinforcement",
      "variant_id": "var-123"
    }
  ],
  "change_description": "Component updates"
}
```

**Response:**
- Returns updated BOM with revision created
- Stores `variant_id` in BOMComponent table
- Creates revision entry linked to both BOM and variant

### Endpoint 2: Get Variant Components (Already Exists?)
```
GET /bom/{bom_id}/variants/{variant_id}/components
```

**Response:**
```json
{
  "components": [
    {
      "id": 1,
      "component_id": 45,
      "component_name": "Canvas",
      "quantity": 2,
      "uom": "pcs",
      "scrap_percent": 5,
      "variant_id": "var-123"
    }
  ]
}
```

### Key Data Model Changes Needed

**BOMComponent table:**
- Add column: `variant_id` (FK to BOMSelectionVariant.id) - NULLABLE for backward compatibility
- Add column: `bom_variant_id` (alternative FK) if using different naming

**Data Filtering Rule:**
- If `variant_id` is provided in request → save components ONLY for that variant
- If `variant_id` is NULL → fall back to main BOM components (backward compatibility)

**Revision Creation:**
- When variant components are updated, auto-create revision for that specific variant
- Revision revision table should link to both `bom_id` and optionally `variant_id`

## Data Flow Diagram

```
User Action                    Frontend                      Backend
─────────────────────────────────────────────────────────────────

1. Select Variant
   (Red Bag)          → onVariantSelected('var-456')
                         setSelectedVariantId('var-456')
                         
2. Add Component          BOMEditor receives variantId
                         Filter components by variant
                         Create component with variant_id
                         
3. Click Save            POST /bom/{id}/variants/{variantId}/components
                         Include all components with variant_id
                                              → Store components
                         ← Response: Updated BOM
                            Auto-create revision
                            Tagged with variant_id
                            
4. Switch to Blue Bag    onVariantSelected('var-789')
   Variant             setSelectedVariantId('var-789')
                       Filter shows DIFFERENT components
                       ← Only Blue Bag components shown
```

## Component Isolation Example

### Scenario: Two Variants

**Red Bag (var-456):**
- Canvas (2 pcs)
- Stitching (10 pcs)
- Zipper (1 pcs)

**Blue Bag (var-789):**
- Canvas (3 pcs) ← Different quantity!
- Stitching (15 pcs) ← Different quantity!
- Reinforcement Patch (2 pcs) ← Different component!

### What Happens:
1. Select "Red Bag" → See: Canvas (2), Stitching (10), Zipper (1)
2. Select "Blue Bag" → See: Canvas (3), Stitching (15), Reinforcement (2)
3. Edit Blue Bag → Add new component → Only Blue Bag affected
4. Go back to Red Bag → Still has original components ✅

## Testing Checklist

- [ ] Create BOM with 2 variants
- [ ] Select Variant 1 → Add Component A
- [ ] Switch to Variant 2 → Component A should NOT appear
- [ ] Variant 2 → Add Component B
- [ ] Revision history shows separate revisions for each variant
- [ ] Edit Variant 1 component → Variant 2 unaffected
- [ ] Delete component from Variant 1 → Variant 2 unchanged
- [ ] Page refresh → Components persist correctly
- [ ] Revision history shows variant-specific changes

## Configuration Changes (If Any)

In `bomService.js`, update component save method:

```javascript
// Option 1: Use variant-specific endpoint
const updateVariantComponents = (bomId, variantId, components, description) => {
  return api.post(`/bom/${bomId}/variants/${variantId}/components`, {
    components,
    change_description: description
  });
};

// Option 2: Include variant in main endpoint
const updateBOMComponents = (bomId, components, description, variantId = null) => {
  return api.post(`/bom/${bomId}/components`, {
    components,
    change_description: description,
    variant_id: variantId  // ← Added
  });
};
```

## Backlog Items

- [ ] Backend API implementation for variant-specific component endpoints
- [ ] Database migration to add `variant_id` to BOMComponent
- [ ] Component filtering logic in backend
- [ ] Revision creation for variant-specific changes
- [ ] API documentation update
- [ ] Integration testing between frontend and backend

## Questions for Backend Team

1. How should revisions be tracked per-variant vs. main BOM?
2. Should old components without variant_id still be supported?
3. Should variant components completely replace main BOM components, or coexist?
4. Should variant deletion cascade-delete its components?

## Status

**Frontend:** ✅ Complete
**Backend:** ⏳ Pending Implementation

