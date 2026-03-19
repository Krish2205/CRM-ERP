# Canvas Bag Multi-BOM Implementation Guide

## Overview

This implementation enables you to create **multiple BOMs for the same finished product** (Canvas Bag) with **different characteristic combinations** (Color, Size, Pattern, etc.). Each combination creates a unique BOM that is linked to the material master.

## System Architecture

### Key Components

1. **Material Master (Materials Table)**
   - Finished product: "Canvas Bag" marked as `is_configurable = True`
   - Stores base product information

2. **Characteristics**
   - Reusable characteristics (COLOR, SIZE, PATTERN, LINING, WATERPROOF, etc.)
   - Each characteristic has predefined values

3. **ProductCharacteristic**
   - Links Canvas Bag material to applicable characteristics
   - Stores display sequence and requirements

4. **CharacteristicValue**
   - Predefined values for each characteristic
   - Example: For COLOR → Red, Blue, Green, Black, etc.

5. **BOMHeader & BOMComponent**
   - Standard BOM structure for components

6. **BOMSelectionVariant** (NEW)
   - Explicitly stores the characteristic selections for each BOM
   - Links BOM → Material → Characteristic Selections
   - Enables multiple BOMs of same product with different characteristics

## Database Setup

### 1. Create Canvas Bag Material

```sql
-- Canvas Bag as a configurable finished product
INSERT INTO materials (code, name, material_type, category, base_uom, standard_cost, is_configurable, is_active)
VALUES ('CANVAS-BAG', 'Canvas Bag', 'FG', 'Finished Goods', 'PC', 100.00, TRUE, TRUE);
```

### 2. Create Characteristics

```sql
-- Color Characteristic
INSERT INTO characteristics (char_code, char_name, data_type, is_mandatory, is_active)
VALUES ('COLOR', 'Color', 'String', TRUE, TRUE);

-- Size Characteristic
INSERT INTO characteristics (char_code, char_name, data_type, unit, is_mandatory, is_active)
VALUES ('SIZE', 'Bag Size', 'String', NULL, TRUE, TRUE);

-- Pattern Characteristic
INSERT INTO characteristics (char_code, char_name, data_type, is_mandatory, is_active)
VALUES ('PATTERN', 'Pattern Design', 'String', FALSE, TRUE);

-- Lining Characteristic
INSERT INTO characteristics (char_code, char_name, data_type, is_mandatory, is_active)
VALUES ('LINING', 'Lining Material', 'String', FALSE, TRUE);

-- Waterproof Characteristic
INSERT INTO characteristics (char_code, char_name, data_type, is_mandatory, is_active)
VALUES ('WATERPROOF', 'Waterproof', 'String', FALSE, TRUE);
```

### 3. Create Characteristic Values

```sql
-- Color Values
INSERT INTO characteristic_values (char_id, value_code, value_description, sort_order, is_active)
VALUES 
  ((SELECT id FROM characteristics WHERE char_code='COLOR'), 'RED', 'Red Color', 1, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='COLOR'), 'BLUE', 'Blue Color', 2, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='COLOR'), 'GREEN', 'Green Color', 3, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='COLOR'), 'BLACK', 'Black Color', 4, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='COLOR'), 'NAVY', 'Navy Blue', 5, TRUE);

-- Size Values
INSERT INTO characteristic_values (char_id, value_code, value_description, sort_order, is_active)
VALUES 
  ((SELECT id FROM characteristics WHERE char_code='SIZE'), 'SMALL', 'Small Size (20L)', 1, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='SIZE'), 'MEDIUM', 'Medium Size (30L)', 2, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='SIZE'), 'LARGE', 'Large Size (40L)', 3, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='SIZE'), 'XLARGE', 'Extra Large Size (50L)', 4, TRUE);

-- Pattern Values
INSERT INTO characteristic_values (char_id, value_code, value_description, sort_order, is_active)
VALUES 
  ((SELECT id FROM characteristics WHERE char_code='PATTERN'), 'SOLID', 'Solid Color', 1, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='PATTERN'), 'STRIPED', 'Striped Pattern', 2, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='PATTERN'), 'CHECKERED', 'Checkered Pattern', 3, TRUE);

-- Lining Values
INSERT INTO characteristic_values (char_id, value_code, value_description, sort_order, is_active)
VALUES 
  ((SELECT id FROM characteristics WHERE char_code='LINING'), 'COTTON', 'Cotton Lining', 1, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='LINING'), 'POLYESTER', 'Polyester Lining', 2, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='LINING'), 'SATIN', 'Satin Lining', 3, TRUE);

-- Waterproof Values
INSERT INTO characteristic_values (char_id, value_code, value_description, sort_order, is_active)
VALUES 
  ((SELECT id FROM characteristics WHERE char_code='WATERPROOF'), 'YES', 'Waterproof Coating', 1, TRUE),
  ((SELECT id FROM characteristics WHERE char_code='WATERPROOF'), 'NO', 'No Waterproof', 2, TRUE);
```

### 4. Link Characteristics to Canvas Bag

```sql
-- Add characteristics to Canvas Bag material
INSERT INTO product_characteristics (product_id, char_id, is_required, allow_multiple_values, sequence)
VALUES 
  ((SELECT id FROM materials WHERE code='CANVAS-BAG'), (SELECT id FROM characteristics WHERE char_code='COLOR'), TRUE, FALSE, 1),
  ((SELECT id FROM materials WHERE code='CANVAS-BAG'), (SELECT id FROM characteristics WHERE char_code='SIZE'), TRUE, FALSE, 2),
  ((SELECT id FROM materials WHERE code='CANVAS-BAG'), (SELECT id FROM characteristics WHERE char_code='PATTERN'), FALSE, FALSE, 3),
  ((SELECT id FROM materials WHERE code='CANVAS-BAG'), (SELECT id FROM characteristics WHERE char_code='LINING'), FALSE, FALSE, 4),
  ((SELECT id FROM materials WHERE code='CANVAS-BAG'), (SELECT id FROM characteristics WHERE char_code='WATERPROOF'), FALSE, FALSE, 5);
```

## API Endpoints

### 1. Get Characteristics for a Material

**Endpoint:** `GET /api/bom-variants/{material_id}/characteristics`

Get all characteristics and their available values for Canvas Bag.

**Response:**
```json
[
  {
    "id": 1,
    "char_code": "COLOR",
    "char_name": "Color",
    "data_type": "String",
    "is_required": true,
    "sequence": 1,
    "values": [
      {"id": 1, "value_code": "RED", "value_description": "Red Color", "is_active": true},
      {"id": 2, "value_code": "BLUE", "value_description": "Blue Color", "is_active": true}
    ]
  },
  {
    "id": 2,
    "char_code": "SIZE",
    "char_name": "Bag Size",
    "data_type": "String",
    "is_required": true,
    "sequence": 2,
    "values": [
      {"id": 3, "value_code": "SMALL", "value_description": "Small Size (20L)", "is_active": true},
      {"id": 4, "value_code": "LARGE", "value_description": "Large Size (40L)", "is_active": true}
    ]
  }
]
```

### 2. Create a BOM with Characteristic Selections

**Endpoint:** `POST /api/bom-variants/`

Create a new BOM for Canvas Bag with specific characteristic selections.

**Request:**
```json
{
  "material_id": 1,
  "variant_name": "Red Large Canvas Bag with Cotton Lining",
  "variant_code": "CANVAS-BAG-RED-LARGE-COTTON",
  "selections": {
    "COLOR": "RED",
    "SIZE": "LARGE",
    "PATTERN": "SOLID",
    "LINING": "COTTON",
    "WATERPROOF": "YES"
  },
  "description": "Premium red canvas bag in large size with solid pattern and cotton lining",
  "bom_components": [
    {
      "component_id": 10,
      "sequence": 1,
      "quantity": 2.5,
      "uom": "KG",
      "notes": "Canvas fabric"
    },
    {
      "component_id": 11,
      "sequence": 2,
      "quantity": 0.5,
      "uom": "KG",
      "notes": "Cotton lining"
    }
  ],
  "notes": "Premium quality materials"
}
```

**Response:**
```json
{
  "id": 1,
  "bom_id": 100,
  "material_id": 1,
  "variant_code": "CANVAS-BAG-RED-LARGE-COTTON",
  "variant_name": "Red Large Canvas Bag with Cotton Lining",
  "selections": {
    "COLOR": "RED",
    "SIZE": "LARGE",
    "PATTERN": "SOLID",
    "LINING": "COTTON",
    "WATERPROOF": "YES"
  },
  "material_code": "CANVAS-BAG",
  "material_name": "Canvas Bag",
  "bom_number": "BOM-1-20260317143052",
  "bom_revision": "A",
  "created_at": "2026-03-17T14:30:52Z"
}
```

### 3. Get All BOM Variants for a Material

**Endpoint:** `GET /api/bom-variants/{material_id}`

Get all created BOM variants for Canvas Bag along with available characteristics.

**Response:**
```json
{
  "material_id": 1,
  "material_code": "CANVAS-BAG",
  "material_name": "Canvas Bag",
  "is_configurable": true,
  "characteristics": [
    {
      "id": 1,
      "char_code": "COLOR",
      "char_name": "Color",
      "is_required": true,
      "values": [...]
    }
  ],
  "variants": [
    {
      "id": 1,
      "bom_id": 100,
      "variant_code": "CANVAS-BAG-RED-LARGE-COTTON",
      "variant_name": "Red Large Canvas Bag",
      "selections": {
        "COLOR": "RED",
        "SIZE": "LARGE",
        "LINING": "COTTON"
      },
      "bom_number": "BOM-1-20260317143052",
      "is_active": true
    },
    {
      "id": 2,
      "bom_id": 101,
      "variant_code": "CANVAS-BAG-BLUE-SMALL",
      "variant_name": "Blue Small Canvas Bag",
      "selections": {
        "COLOR": "BLUE",
        "SIZE": "SMALL",
        "LINING": "POLYESTER"
      },
      "bom_number": "BOM-1-20260317143105",
      "is_active": true
    }
  ],
  "total_variants": 2
}
```

### 4. Update a BOM Variant

**Endpoint:** `PUT /api/bom-variants/variant/{variant_id}`

Update variant details like name, description, or characteristic selections.

**Request:**
```json
{
  "variant_name": "Updated Red Large Canvas Bag",
  "description": "Updated description",
  "selections": {
    "COLOR": "RED",
    "SIZE": "LARGE",
    "LINING": "SATIN"
  },
  "is_active": true
}
```

### 5. Get Single BOM Variant

**Endpoint:** `GET /api/bom-variants/variant/{variant_id}`

Get details of a specific BOM variant.

### 6. Delete a BOM Variant

**Endpoint:** `DELETE /api/bom-variants/variant/{variant_id}`

Delete a BOM variant (also deletes the associated BOM).

### 7. List All BOM Variants

**Endpoint:** `GET /api/bom-variants/search/all`

List all BOM variants with optional filters.

**Query Parameters:**
- `material_id`: Filter by material ID
- `is_active`: Filter by active status
- `skip`: Pagination offset (default: 0)
- `limit`: Pagination limit (default: 100)

## Frontend Integration

### Step 1: Select Canvas Bag as Finished Product

```javascript
const material_id = 1; // Canvas Bag

// Get characteristics
const response = await fetch(`/api/bom-variants/${material_id}/characteristics`);
const characteristics = await response.json();

// Display characteristics in form
// User can select: Color, Size, Pattern, Lining, Waterproof
```

### Step 2: Collect User Selections

```javascript
const selections = {
  COLOR: "RED",
  SIZE: "LARGE",
  PATTERN: "SOLID",
  LINING: "COTTON",
  WATERPROOF: "YES"
};
```

### Step 3: Create BOM with Selections

```javascript
const bomVariant = {
  material_id: 1,
  variant_name: "Red Large Canvas Bag",
  selections: selections,
  bom_components: [], // Will be populated with components
  notes: "Premium quality"
};

const response = await fetch('/api/bom-variants/', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(bomVariant)
});

const variant = await response.json();
console.log(`BOM Created: ${variant.bom_number}`);
```

### Step 4: Show All Variants for a Product

```javascript
const response = await fetch(`/api/bom-variants/1`);
const summary = await response.json();

// Display all variants in a table
summary.variants.forEach(variant => {
  console.log(`${variant.variant_code}: ${variant.variant_name}`);
  console.log(`Selections: ${JSON.stringify(variant.selections)}`);
});
```

## Use Case Walk-through

### Scenario: Creating Multiple Canvas Bag BOMs

1. **Admin User Creates Characteristics** (One-time setup)
   - Uses the Characteristics API to create Color, Size, Pattern, etc.
   - Adds values like Red, Blue, Green, Small, Large, Solid, Striped

2. **Admin Links Characteristics to Canvas Bag** (One-time setup)
   - Uses ProductCharacteristic to link all characteristics to Canvas Bag

3. **Order Processing Team Creates BOMs**
   - Customer Order: "Red Large Canvas Bag with Cotton Lining, Waterproof"
   - Team calls: `POST /api/bom-variants/`
   - System creates a new BOM with those specific characteristics
   - Results in: `CANVAS-BAG-RED-LARGE-COTTON-WATERPROOF` variant

4. **Manufacturing Uses BOM Variant**
   - Manufacturing team fetches the specific BOM variant
   - Uses the components and quantities defined in that BOM
   - Produces the exact product according to characteristic selections

5. **Cost Analysis**
   - Different characteristic selections may have different component costs
   - Each variant BOM tracks its own component costs

## Advanced Features

### Conditional Components (Optional)

If certain components are only needed for specific characteristic combinations:

```sql
-- Add to SuperBOMComponent or create a rule-based system:
-- Example: Waterproof coating only if WATERPROOF='YES'
```

### Quantity Formulas

Different characteristics might affect component quantities:

```sql
-- Example: Large bags need more fabric than small bags
-- FABRIC_QUANTITY = SIZE_FACTOR * BASE_QUANTITY
```

### Material Substitution

Link different materials for different characteristic values:

```sql
-- Cotton lining uses material_id=20
-- Satin lining uses material_id=21
-- System automatically selects correct material based on LINING characteristic
```

## Database Schema Summary

```
Materials (Canvas Bag - is_configurable=TRUE)
    ↓
ProductCharacteristic (Links to COLOR, SIZE, PATTERN, LINING, WATERPROOF)
    ↓
Characteristics + CharacteristicValues (Red, Blue, Small, Large, etc.)
    ↓
BOMSelectionVariant (Stores specific selections like RED+LARGE+COTTON)
    ↓
BOMHeader (Actual BOM with components)
    ↓
BOMComponent (Canvas fabric, cotton lining, zippers, etc.)
    ↓
Material Master (Raw materials and components)
```

## Benefits

✅ **Multiple BOMs for Same Product**: Create different BOMs for different characteristic combinations
✅ **Linked to Material Master**: Each variant maintains full link to finished product material
✅ **Flexible Characteristics**: Easy to add new characteristics (Waterproof, Strap Type, etc.)
✅ **Cost Tracking**: Each variant BOM can have different component costs
✅ **Variant Management**: All variants stored in dedicated table for easy retrieval
✅ **Scalability**: Works for simple characteristics (Color) or complex ones (Strap Configuration)
✅ **Material Master Linkage**: Components are always linked to material master for consistency

## Troubleshooting

**Issue:** Cannot create BOM variant - "Material is not configurable"
- **Solution:** Mark Canvas Bag material as `is_configurable = TRUE`

**Issue:** Characteristic value not found
- **Solution:** Ensure the characteristic value exists for the characteristic (check CharacteristicValue table)

**Issue:** Characteristic not applicable to material
- **Solution:** Ensure characteristics are linked via ProductCharacteristic table

**Issue:** Multiple BOMs show same selections
- **Solution:** Check variant_code uniqueness - should not have duplicates
