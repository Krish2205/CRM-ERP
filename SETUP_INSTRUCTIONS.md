# Setup Instructions for Configurable Manufacturing System

## Quick Start

### 1. Initialize Database

The system is ready to use! The new characteristics and configuration tables will be created automatically when the database initializes.

```powershell
# This is already done in backend/app/db/init_db.py
# Just run the backend normally
python backend/main.py
```

### 2. Verify Installation

The new models and endpoints will be available immediately. Test by running:

```powershell
# In a new terminal
$params = @{ username = "admin@test.com"; password = "admin123" }
$response = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/auth/login" `
    -Method POST -Body $params -ContentType "application/x-www-form-urlencoded"
$token = $response.access_token

# Test new endpoint
$headers = @{ Authorization = "Bearer $token" }
Invoke-RestMethod -Uri "http://localhost:8000/api/v1/config/characteristics/" `
    -Method GET -Headers $headers
```

### 3. Setup Bag Manufacturing

Run the automated setup script:

```powershell
Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope Process
.\setup_bag_manufacturing_config.ps1
```

This will automatically:
- Create all bag manufacturing characteristics (Color, Size, Material Type, Lining, Zipper Type)
- Add characteristic values (Red, Blue, Black, Small, Medium, Large, etc.)
- Create a configurable bag material
- Create a Super BOM with conditional components
- Create 3 sample configurations
- Generate 3 order-specific BOMs

## What's New

### 8 New Database Tables

1. **characteristics** - Configuration attributes (Color, Size, etc.)
2. **characteristic_values** - Possible values (Red, Blue, etc.)
3. **product_characteristics** - Links products to characteristics
4. **super_boms** - Master template for variants
5. **super_bom_components** - Components with dependency rules
6. **bom_configurations** - Customer's configuration choices
7. **configuration_boms** - Generated order-specific BOMs
8. **configuration_bom_components** - Evaluated components

### 13 New API Endpoints

**Characteristics:**
- `POST /api/v1/config/characteristics/` - Create
- `GET /api/v1/config/characteristics/` - List
- `GET /api/v1/config/characteristics/{id}` - Get
- `PUT /api/v1/config/characteristics/{id}` - Update
- `POST /api/v1/config/characteristics/{id}/values/` - Add value
- `GET /api/v1/config/characteristics/{id}/values/` - List values

**Product Configuration:**
- `POST /api/v1/config/product-characteristics/` - Link to product
- `GET /api/v1/config/product-characteristics/product/{id}` - Get product config

**Super BOM:**
- `POST /api/v1/config/super-bom/` - Create
- `GET /api/v1/config/super-bom/` - List
- `GET /api/v1/config/super-bom/{id}` - Get
- `POST /api/v1/config/super-bom/{id}/components/` - Add component

**Configurations:**
- `POST /api/v1/config/configurations/` - Create
- `GET /api/v1/config/configurations/` - List
- `GET /api/v1/config/configurations/{id}` - Get

**Configuration BOM Generation:**
- `POST /api/v1/config/configuration-bom/generate/` - Generate
- `GET /api/v1/config/configuration-bom/{id}` - Get

## Example Workflow

### Step 1: Create Characteristics
```json
POST /api/v1/config/characteristics/
{
    "char_code": "COLOR",
    "char_name": "Color",
    "data_type": "String",
    "is_mandatory": true
}
```

### Step 2: Add Values
```json
POST /api/v1/config/characteristics/1/values/
{
    "value_code": "Red",
    "value_description": "Red Color",
    "sort_order": 1
}
```

### Step 3: Mark Product as Configurable
```json
PUT /api/v1/materials/{product_id}
{
    "is_configurable": true
}
```

### Step 4: Link Characteristics to Product
```json
POST /api/v1/config/product-characteristics/
{
    "product_id": 101,
    "char_id": 1,
    "is_required": true,
    "sequence": 1
}
```

### Step 5: Create Super BOM
```json
POST /api/v1/config/super-bom/
{
    "product_id": 101,
    "super_bom_number": "SB-BAG-001",
    "version": "1.0",
    "description": "Premium Bag",
    "components": [
        {
            "material_id": 201,
            "sequence": 10,
            "quantity": 2.5,
            "dependency_rule": "COLOR='Red'"
        }
    ]
}
```

### Step 6: Create Configuration
```json
POST /api/v1/config/configurations/
{
    "product_id": 101,
    "configuration_code": "BAG-RED-001",
    "configuration_data": {
        "COLOR": "Red",
        "SIZE": "Large"
    }
}
```

### Step 7: Generate BOM
```json
POST /api/v1/config/configuration-bom/generate/
{
    "product_id": 101,
    "super_bom_id": 1,
    "configuration_id": 1,
    "order_id": 1001
}
```

## Key Features

✅ **Dynamic BOM Generation** - Creates order-specific BOMs at runtime
✅ **Rule-Based Selection** - Boolean logic for component inclusion
✅ **Quantity Formulas** - Dynamic quantities based on characteristics
✅ **Cost Calculation** - Automatic cost roll-up
✅ **Version Control** - Track Super BOM changes
✅ **Scalability** - Handles unlimited variants
✅ **No BOM Explosion** - 1 template instead of N BOMs

## Dependency Rules

Rules are evaluated as Python expressions against configuration data:

```
COLOR='Red'                                    # Simple equality
SIZE='Large' OR SIZE='XL'                      # Boolean OR
ZIPPER_TYPE='YKK'                              # String match
LINING='Leather' AND SIZE>='Large'            # AND with comparisons
COMPARTMENTS >= 3                              # Numeric comparison
WATERPROOF='Yes' OR COLOR='Blue'              # Complex logic
```

## Quantity Formulas

Quantities can be calculated dynamically:

```
COMPARTMENTS * 2 + 1                           # Math expression
POCKET_COUNT * 0.5                             # Multiplication
SIZE_VALUE * 4                                 # Multiple calculations
```

## Architecture Benefits

1. **Reduce Database Size**
   - Before: 1000 BOMs for 1000 variants
   - After: 1 Super BOM (automatic generation)
   
2. **Easier Maintenance**
   - Change rules in Super BOM
   - All future orders use new rules
   
3. **Cost Simulation**
   - Generate BOM before creating order
   - Show customer the exact cost
   
4. **Audit Trail**
   - Full history of configurations
   - Track what was used for each order

## Troubleshooting

### Issue: "401 Unauthorized"
- Make sure you're passing the Bearer token in headers
- Token format: `Authorization: Bearer {token}`

### Issue: "Characteristic code already exists"
- The characteristic already exists in database
- Update it instead or use different code

### Issue: "Material is not marked as configurable"
- Mark the material with `is_configurable: true` first

### Issue: "Configuration and Super BOM must belong to same product"
- Ensure configuration_id and super_bom_id are for the same product

## Files Added

- `/backend/app/models/characteristics.py` - Data models
- `/backend/app/schemas/characteristics.py` - Pydantic schemas
- `/backend/app/api/v1/endpoints/characteristics.py` - API endpoints
- `/CONFIGURABLE_MANUFACTURING_SYSTEM.md` - Detailed documentation
- `/setup_bag_manufacturing_config.ps1` - Automated setup script
- `/SETUP_INSTRUCTIONS.md` - This file

## Next Steps

1. Run `setup_bag_manufacturing_config.ps1` to populate sample data
2. Test the API endpoints using Postman or PowerShell
3. Review generated BOMs to verify configurations work correctly
4. Create custom characteristics for your products
5. Build frontend UI to show configuration options to customers

## Support

For detailed information on:
- Architecture and data model: See `CONFIGURABLE_MANUFACTURING_SYSTEM.md`
- API examples: See setup script `setup_bag_manufacturing_config.ps1`
- Implementation details: Review `/backend/app/api/v1/endpoints/characteristics.py`
