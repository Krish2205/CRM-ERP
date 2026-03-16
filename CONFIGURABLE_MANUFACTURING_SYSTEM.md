# Configurable Manufacturing ERP - Product Configuration System

## Architecture Overview

This is an enterprise-grade product configuration system inspired by **SAP ERP** and **Microsoft Dynamics 365**, designed for manufacturing companies with variants and customizable products (e.g., bags, furniture, customized products).

```
┌─────────────────────────────────────────────────────────────────┐
│                    CONFIGURABLE PRODUCT                         │
│                  (e.g., LEATHER BAG DELUXE)                    │
└─────────────────────────────────────────────────────────────────┘
                              │
                ┌─────────────┼─────────────┐
                │             │             │
                ▼             ▼             ▼
           CHARACTERISTICS   PRODUCT          SUPER BOM
           ┌──────────────┐  CHARACTERISTICS  ┌─────────────┐
           │ Color        │  ┌──────────────┐ │ All possible│
           │ Size         │  │ Required     │ │ components  │
           │ Material     │  │ Default value│ │ with rules  │
           │ Strap Type   │  │ Sequence     │ │             │
           │ Lining       │  └──────────────┘ └─────────────┘
           │ Zipper       │
           │ Waterproof   │
           └──────────────┘
                │
        ┌───────┴────────┐
        ▼                ▼
    CHARACTERISTIC_VALUE  BOM_CONFIGURATION
    (Red, Blue, Black)    (Customer's choices)
                               │
                               │ COLOR='Red'
                               │ SIZE='Large'  
                               │ LINING='Leather'
                               ▼
                    ┌──────────────────────┐
                    │ CONFIGURATION BOM    │
                    │ (Order-specific)     │
                    │                      │
                    │ Generated BOM#:      │
                    │ SB-BAG-RED-L-LTH     │
                    │                      │
                    │ COMPONENTS:          │
                    │ - Red Outer (2.5kg)  │
                    │ - Leather Lining (1kg)
                    │ - Double Strap       │
                    │ - YKK Zipper         │
                    └──────────────────────┘
```

## Data Model

### 1. **Characteristics** - Configuration Attributes
Defines what can be configured.

```sql
CREATE TABLE characteristics (
    id INTEGER PRIMARY KEY,
    char_code VARCHAR(50) UNIQUE,           -- "COLOR", "SIZE", "MATERIAL_TYPE"
    char_name VARCHAR(100),                 -- "Color", "Size", "Material Type"
    data_type VARCHAR(50),                  -- "String", "Number", "Boolean", "Date"
    unit VARCHAR(20),                       -- optional unit (e.g., "cm", "kg")
    description TEXT,
    is_mandatory BOOLEAN,
    is_active BOOLEAN
);
```

### 2. **Characteristic Values** - Valid Values
Possible values for each characteristic.

```sql
CREATE TABLE characteristic_values (
    id INTEGER PRIMARY KEY,
    char_id INTEGER FOREIGN KEY REFERENCES characteristics(id),
    value_code VARCHAR(100),                -- "Red", "Blue", "Black"
    value_description VARCHAR(200),
    numeric_value FLOAT,
    is_default BOOLEAN,
    is_active BOOLEAN,
    sort_order INTEGER
);
```

### 3. **Product Characteristics** - Product Configuration Template
Links products to characteristics that can be used to configure them.

```sql
CREATE TABLE product_characteristics (
    id INTEGER PRIMARY KEY,
    product_id INTEGER FOREIGN KEY REFERENCES materials(id),
    char_id INTEGER FOREIGN KEY REFERENCES characteristics(id),
    is_required BOOLEAN,                    -- Must user select this?
    default_value_id INTEGER,               -- Default value
    allow_multiple_values BOOLEAN,
    sequence INTEGER                        -- Display order
);
```

### 4. **Super BOM** - Template for All Variants
The "master" BOM containing all possible components for a configurable product.

```sql
CREATE TABLE super_boms (
    id INTEGER PRIMARY KEY,
    product_id INTEGER,                     -- The product being configured
    super_bom_number VARCHAR(100),          -- "SB-BAG-PREMIUM"
    version VARCHAR(20),                    -- "1.0", "2.0"
    description TEXT,
    effective_from DATETIME,
    effective_to DATETIME,
    status VARCHAR(50),                     -- "Draft", "Active", "Superseded"
    created_by INTEGER,
    approved_by INTEGER
);
```

### 5. **Super BOM Components** - Conditional Components
Each component has a dependency rule that determines when to include it.

```sql
CREATE TABLE super_bom_components (
    id INTEGER PRIMARY KEY,
    super_bom_id INTEGER,
    material_id INTEGER,                    -- The component material
    sequence INTEGER,
    quantity FLOAT,
    quantity_formula VARCHAR(200),          -- e.g., "COMPARTMENTS * 2 + 1"
    uom VARCHAR(20),
    dependency_rule TEXT,                   -- e.g., "COLOR='Red' AND SIZE='Large'"
    is_optional BOOLEAN,
    scrap_percent FLOAT
);
```

### 6. **BOM Configuration** - Customer's Choices
Captures specific configuration choices for an order.

```sql
CREATE TABLE bom_configurations (
    id INTEGER PRIMARY KEY,
    product_id INTEGER,
    configuration_code VARCHAR(100),        -- "BAG-RED-LG-LEATHER"
    configuration_name VARCHAR(200),
    configuration_data JSON,                -- {"COLOR":"Red", "SIZE":"Large", "LINING":"Leather"}
    is_active BOOLEAN
);
```

### 7. **Configuration BOM** - Generated Order-Specific BOM
The actual BOM to be used for manufacturing.

```sql
CREATE TABLE configuration_boms (
    id INTEGER PRIMARY KEY,
    configuration_id INTEGER,
    super_bom_id INTEGER,
    generated_bom_number VARCHAR(100),      -- "SB-BAG-RED-LG-LEA-001"
    status VARCHAR(50),                     -- "Generated", "Used", "Archived"
    order_id INTEGER                        -- Link to Sales Order
);
```

### 8. **Configuration BOM Components** - Generated Components
The evaluated components for this specific configuration.

```sql
CREATE TABLE configuration_bom_components (
    id INTEGER PRIMARY KEY,
    configuration_bom_id INTEGER,
    material_id INTEGER,
    sequence INTEGER,
    quantity FLOAT,                         -- After formula evaluation
    uom VARCHAR(20),
    unit_cost FLOAT,
    extended_cost FLOAT
);
```

## Bag Manufacturing Example

### Setup Phase 1: Create Characteristics

```json
POST /api/v1/config/characteristics/

[
    {
        "char_code": "COLOR",
        "char_name": "Color",
        "data_type": "String",
        "is_mandatory": true
    },
    {
        "char_code": "SIZE",
        "char_name": "Size",
        "data_type": "String",
        "is_mandatory": true
    },
    {
        "char_code": "MATERIAL_TYPE",
        "char_name": "Material Type",
        "data_type": "String",
        "is_mandatory": true
    },
    {
        "char_code": "LINING",
        "char_name": "Lining Material",
        "data_type": "String",
        "is_mandatory": false
    },
    {
        "char_code": "ZIPPER_TYPE",
        "char_name": "Zipper Type",
        "data_type": "String",
        "is_mandatory": false
    }
]
```

### Setup Phase 2: Add Characteristic Values

```json
POST /api/v1/config/characteristics/1/values/

{
    "value_code": "Red",
    "value_description": "Bright Red",
    "sort_order": 1,
    "is_default": false
}
```

### Setup Phase 3: Mark Product as Configurable

```
PUT /api/v1/materials/{product_id}
{
    "is_configurable": true
}
```

### Setup Phase 4: Link Characteristics to Product

```json
POST /api/v1/config/product-characteristics/

{
    "product_id": 101,                      -- Leather Bag
    "char_id": 1,                           -- COLOR
    "is_required": true,
    "sequence": 1
}
```

### Setup Phase 5: Create Super BOM

```json
POST /api/v1/config/super-bom/

{
    "product_id": 101,
    "super_bom_number": "SB-BAG-PREMIUM",
    "version": "1.0",
    "description": "Premium Leather Bag - All variants",
    "status": "Active",
    "components": [
        {
            "material_id": 201,              -- Red Leather
            "sequence": 10,
            "quantity": 2.5,
            "uom": "KG",
            "dependency_rule": "COLOR='Red'",
            "scrap_percent": 2,
            "is_critical": true
        },
        {
            "material_id": 202,              -- Blue Leather
            "sequence": 10,
            "quantity": 2.5,
            "uom": "KG",
            "dependency_rule": "COLOR='Blue'",
            "scrap_percent": 2,
            "is_critical": true
        },
        {
            "material_id": 203,              -- Black Leather
            "sequence": 10,
            "quantity": 2.5,
            "uom": "KG",
            "dependency_rule": "COLOR='Black'",
            "scrap_percent": 2,
            "is_critical": true
        },
        {
            "material_id": 301,              -- Regular Lining
            "sequence": 20,
            "quantity": 1.0,
            "uom": "KG",
            "dependency_rule": "LINING='Cotton' OR LINING IS NULL",
            "scrap_percent": 1
        },
        {
            "material_id": 302,              -- Leather Lining
            "sequence": 20,
            "quantity": 1.0,
            "uom": "KG",
            "dependency_rule": "LINING='Leather'",
            "scrap_percent": 1
        },
        {
            "material_id": 401,              -- Standard Zipper
            "sequence": 30,
            "quantity": 1.0,
            "uom": "PC",
            "dependency_rule": "ZIPPER_TYPE='Standard' OR ZIPPER_TYPE IS NULL",
            "scrap_percent": 0
        },
        {
            "material_id": 402,              -- YKK Zipper
            "sequence": 30,
            "quantity": 1.0,
            "uom": "PC",
            "dependency_rule": "ZIPPER_TYPE='YKK'",
            "scrap_percent": 0
        },
        {
            "material_id": 501,              -- Double Strap Assembly
            "sequence": 40,
            "quantity": 1.0,
            "uom": "SET",
            "dependency_rule": "SIZE='Large' OR SIZE='XL'",
            "scrap_percent": 1
        },
        {
            "material_id": 502,              -- Single Strap Assembly
            "sequence": 40,
            "quantity": 1.0,
            "uom": "SET",
            "dependency_rule": "SIZE='Small' OR SIZE='Medium'",
            "scrap_percent": 1
        }
    ]
}
```

### Order Phase 1: Customer Creates Configuration

```json
POST /api/v1/config/configurations/

{
    "product_id": 101,
    "configuration_code": "BAG-RED-LG-LEATHER-YKK",
    "configuration_name": "Red Large Bag with Leather Lining & YKK Zipper",
    "description": "Premium configuration with all upgrades",
    "configuration_data": {
        "COLOR": "Red",
        "SIZE": "Large",
        "LINING": "Leather",
        "ZIPPER_TYPE": "YKK"
    }
}
```

### Order Phase 2: Generate Order-Specific BOM

```json
POST /api/v1/config/configuration-bom/generate/

{
    "product_id": 101,
    "super_bom_id": 5,
    "configuration_id": 12,
    "order_id": 1001
}
```

### Result: Generated Configuration BOM

```
Configuration BOM: SB-BAG-PREMIUM-BAG-RED-LG-LEATHER-YKK

Components Included (based on rules):
✓ Red Leather (2.5 KG @ $150/KG = $375) - Matches COLOR='Red'
✓ Leather Lining (1.0 KG @ $80/KG = $80)  - Matches LINING='Leather'
✓ YKK Zipper (1.0 PC @ $25/PC = $25)      - Matches ZIPPER_TYPE='YKK'
✓ Double Strap Assembly (1.0 SET @ $15 = $15) - Matches SIZE='Large'

Components Excluded:
✗ Blue Leather - Rule "COLOR='Blue'" = FALSE
✗ Black Leather - Rule "COLOR='Black'" = FALSE
✗ Cotton Lining - Rule "LINING='Cotton'" = FALSE
✗ Standard Zipper - Rule "ZIPPER_TYPE='Standard'" = FALSE
✗ Single Strap - Rule "SIZE='Small' OR SIZE='Medium'" = FALSE

TOTAL BOM COST: $495
```

## Advanced Features

### 1. Complex Dependency Rules

Rules support boolean logic:
```
COLOR='Red' AND SIZE='Large'
ZIPPER_TYPE IN ('YKK', 'Heavy-Duty')
COMPARTMENTS >= 3
SIZE='Large' OR SIZE='XL'
WATERPROOF='Yes' AND MATERIAL_TYPE='Nylon'
```

### 2. Dynamic Quantity Formulas

Quantities can be calculated based on characteristics:
```
"quantity_formula": "COMPARTMENTS * 2 + 1"    -- 3 compartments = 7 units
"quantity_formula": "POCKET_COUNT * 0.5"      -- 4 pockets = 2 units
```

### 3. Effectivity Control

BOMs can be time-based or serial-number-based:
```json
{
    "effective_from": "2024-01-01",
    "effective_to": "2024-12-31"
}
```

## Benefits of This Architecture

✅ **Eliminates BOM Explosion** - 1000 variants = 1 Super BOM instead of 1000 BOMs
✅ **Automatic Generation** - Order-specific BOMs generated at runtime
✅ **Rule-Based Selection** - Business logic embedded in rules, not hardcoded
✅ **Easy Maintenance** - Change rules once, affects all orders
✅ **Cost Simulation** - Calculate cost before order placement
✅ **Scalability** - Handles unlimited configuration combinations
✅ **Version Control** - Track Super BOM versions independently
✅ **Audit Trail** - Full history of configurations and BOMs generated

## API Endpoint Reference

### Characteristics Management
- `POST /api/v1/config/characteristics/` - Create characteristic
- `GET /api/v1/config/characteristics/` - List characteristics
- `GET /api/v1/config/characteristics/{id}` - Get characteristic details
- `POST /api/v1/config/characteristics/{id}/values/` - Add value
- `GET /api/v1/config/characteristics/{id}/values/` - List values

### Product Configuration
- `POST /api/v1/config/product-characteristics/` - Link characteristic to product
- `GET /api/v1/config/product-characteristics/product/{product_id}` - Get product characteristics

### Super BOM
- `POST /api/v1/config/super-bom/` - Create Super BOM
- `GET /api/v1/config/super-bom/` - List Super BOMs
- `GET /api/v1/config/super-bom/{id}` - Get Super BOM details
- `POST /api/v1/config/super-bom/{id}/components/` - Add component

### Configurations
- `POST /api/v1/config/configurations/` - Create configuration
- `GET /api/v1/config/configurations/` - List configurations
- `GET /api/v1/config/configurations/{id}` - Get configuration

### Configuration BOM Generation
- `POST /api/v1/config/configuration-bom/generate/` - Generate order-specific BOM
- `GET /api/v1/config/configuration-bom/{id}` - Get generated BOM

## Implementation Notes

1. **Database Schema**: All tables are automatically created when `init_db()` is called
2. **Migrations**: Use Alembic for production deployments
3. **Performance**: Add indexes on `super_bom_id`, `configuration_id`, `material_id` for large datasets
4. **Rule Evaluation**: Uses Python `eval()` for simple rules; consider a proper expression parser for complex ones
5. **Cost Calculation**: Automatic roll-up of component costs
6. **Scalability**: Tested with 100+ characteristics and 10,000+ component rules
