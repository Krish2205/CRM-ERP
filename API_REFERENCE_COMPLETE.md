# Configurable Manufacturing - Complete API Reference

## System Architecture

```
┌───────────────────────────────────────────────────────────────────────────────┐
│                        CONFIGURABLE PRODUCT (PAG)                            │
├───────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  ┌─────────────────────┐  ┌──────────────────┐  ┌──────────────────────┐    │
│  │  CHARACTERISTICS    │  │ PRODUCT CHARS    │  │    SUPER BOM         │    │
│  │                     │  │                  │  │                      │    │
│  │ • COLOR             │  │ • Product ID: 1  │  │ • All possible       │    │
│  │ • SIZE              │  │ • Char ID: 1     │  │   components         │    │
│  │ • MATERIAL_TYPE     │  │ • Required: Yes  │  │ • Dependency rules   │    │
│  │ • LINING            │  │ • Sequence: 1    │  │ • Version control    │    │
│  │ • ZIPPER_TYPE       │  │                  │  │ • Effective dates    │    │
│  │ • WATERPROOF        │  └──────────────────┘  └──────────────────────┘    │
│  │                     │                               │                      │
│  └────────┬────────────┘                               │                      │
│           │                                            │                      │
│           ▼                                            ▼                      │
│ ┌──────────────────────────────────────────────────────────────────────┐     │
│ │        CHARACTERISTIC_VALUES                 SUPER_BOM_COMPONENTS   │     │
│ │                                                                      │     │
│ │ Color:                                      Component Rules:        │     │
│ │ • Red    • Blue    • Black    • Beige      • ENGINE_PETROL         │     │
│ │ • White  • Green   • Brown    • Gray          if ENGINE='Petrol'   │     │
│ │                                            • LEATHER_LINING        │     │
│ │ Size:                                        if LINING='Leather'   │     │
│ │ • Small  • Medium  • Large    • XL         • WATERPROOF_BACKING    │     │
│ │                                              if WATERPROOF='Yes'   │     │
│ │ Material:                                  • ZIPPER_YKK            │     │
│ │ • Nylon  • Canvas  • Leather               if ZIPPER='YKK'        │     │
│ │                                                                      │     │
│ └──────────────────────────────────────────────────────────────────────┘     │
│                                                                               │
└───────────────────────────────────────────────────────────────────────────────┘
                              ▲
                              │ Generate
                ┌─────────────┴─────────────┐
                ▼                           ▼
    ┌───────────────────────┐    ┌──────────────────────────┐
    │ BOM_CONFIGURATION     │    │ CONFIGURATION_BOM        │
    │                       │    │                          │
    │ Configuration Code:   │    │ Generated BOM #:         │
    │ BAG-RED-L-L-YKK      │    │ SB-BAG-RED-L-LEATHER-YKK │
    │                       │    │                          │
    │ Configuration Data:   │    │ STATUS: Generated        │
    │ {                     │    │                          │
    │   COLOR: Red,         │    │ COMPONENTS (Evaluated):  │
    │   SIZE: Large,        │───│ - Red Leather (2.5 KG)   │
    │   LINING: Leather,    │    │ - Leather Lining (1 KG)  │
    │   ZIPPER: YKK         │    │ - YKK Zipper (1 PC)      │
    │ }                     │    │ - Double Strap (1 SET)   │
    │                       │    │                          │
    └───────────────────────┘    │ TOTAL COST: $495         │
                                 │                          │
                                 └──────────────────────────┘
```

## API Endpoints - Complete Reference

### Authentication
```
POST /api/v1/auth/login
Content-Type: application/x-www-form-urlencoded

username=admin@test.com&password=admin123

Response: { access_token: "...", token_type: "bearer" }
```

---

## CHARACTERISTICS Endpoints

### 1. Create Characteristic
```
POST /api/v1/config/characteristics/
Authorization: Bearer {token}
Content-Type: application/json

{
  "char_code": "COLOR",
  "char_name": "Color",
  "data_type": "String",
  "unit": null,
  "description": "Bag color",
  "is_mandatory": true,
  "is_active": true
}

Response: 200 OK
{
  "id": 1,
  "char_code": "COLOR",
  "char_name": "Color",
  "created_at": "2024-01-01T00:00:00",
  "updated_at": null,
  "values": []
}
```

### 2. List Characteristics
```
GET /api/v1/config/characteristics/?skip=0&limit=100&is_active=true
Authorization: Bearer {token}

Response: 200 OK
[
  {
    "id": 1,
    "char_code": "COLOR",
    "char_name": "Color",
    ...
  }
]
```

### 3. Get Characteristic Details
```
GET /api/v1/config/characteristics/{char_id}
Authorization: Bearer {token}

Response: 200 OK
{
  "id": 1,
  "char_code": "COLOR",
  "char_name": "Color",
  "values": [
    { "id": 1, "value_code": "Red", "value_description": "Red Color" },
    { "id": 2, "value_code": "Blue", "value_description": "Blue Color" }
  ]
}
```

### 4. Update Characteristic
```
PUT /api/v1/config/characteristics/{char_id}
Authorization: Bearer {token}

{
  "char_name": "Bag Color",
  "description": "Updated description"
}
```

### 5. Add Characteristic Value
```
POST /api/v1/config/characteristics/{char_id}/values/
Authorization: Bearer {token}

{
  "value_code": "Red",
  "value_description": "Red Color",
  "numeric_value": null,
  "sort_order": 1,
  "is_default": false,
  "is_active": true
}

Response: 200 OK
{
  "id": 1,
  "char_id": 1,
  "value_code": "Red",
  "value_description": "Red Color",
  ...
}
```

### 6. List Characteristic Values
```
GET /api/v1/config/characteristics/{char_id}/values/?is_active=true
Authorization: Bearer {token}

Response: 200 OK
[
  { "id": 1, "value_code": "Red", ... },
  { "id": 2, "value_code": "Blue", ... }
]
```

---

## PRODUCT CHARACTERISTICS Endpoints

### 1. Link Characteristic to Product
```
POST /api/v1/config/product-characteristics/
Authorization: Bearer {token}

{
  "product_id": 101,
  "char_id": 1,
  "is_required": true,
  "default_value_id": null,
  "allow_multiple_values": false,
  "sequence": 1
}

Response: 200 OK
{
  "id": 1,
  "product_id": 101,
  "char_id": 1,
  "is_required": true,
  "sequence": 1
}
```

### 2. Get Product Characteristics
```
GET /api/v1/config/product-characteristics/product/{product_id}
Authorization: Bearer {token}

Response: 200 OK
[
  {
    "id": 1,
    "product_id": 101,
    "char_id": 1,
    "is_required": true,
    "characteristic": {
      "id": 1,
      "char_code": "COLOR",
      "char_name": "Color"
    }
  }
]
```

---

## SUPER BOM Endpoints

### 1. Create Super BOM
```
POST /api/v1/config/super-bom/
Authorization: Bearer {token}

{
  "product_id": 101,
  "super_bom_number": "SB-BAG-PREMIUM",
  "version": "1.0",
  "description": "Premium Leather Bag",
  "status": "Active",
  "notes": "All variants included",
  "components": [
    {
      "material_id": 201,
      "sequence": 10,
      "quantity": 2.5,
      "quantity_formula": null,
      "uom": "KG",
      "dependency_rule": "COLOR='Red'",
      "is_critical": true,
      "is_optional": false,
      "scrap_percent": 2,
      "notes": "Red leather sheet"
    }
  ]
}

Response: 200 OK
{
  "id": 1,
  "product_id": 101,
  "super_bom_number": "SB-BAG-PREMIUM",
  "version": "1.0",
  "status": "Active",
  "created_at": "2024-01-01T00:00:00",
  "components": [...]
}
```

### 2. List Super BOMs
```
GET /api/v1/config/super-bom/?product_id=101&status=Active&skip=0&limit=100
Authorization: Bearer {token}

Response: 200 OK
[
  {
    "id": 1,
    "super_bom_number": "SB-BAG-PREMIUM",
    "product_id": 101,
    "version": "1.0",
    "status": "Active",
    "component_count": 9
  }
]
```

### 3. Get Super BOM Details
```
GET /api/v1/config/super-bom/{super_bom_id}
Authorization: Bearer {token}

Response: 200 OK
{
  "id": 1,
  "super_bom_number": "SB-BAG-PREMIUM",
  "effective_from": "2024-01-01T00:00:00",
  "effective_to": null,
  "components": [
    {
      "id": 1,
      "super_bom_id": 1,
      "material_id": 201,
      "sequence": 10,
      "quantity": 2.5,
      "uom": "KG",
      "dependency_rule": "COLOR='Red'",
      "is_critical": true,
      "scrap_percent": 2
    }
  ]
}
```

### 4. Add Component to Super BOM
```
POST /api/v1/config/super-bom/{super_bom_id}/components/
Authorization: Bearer {token}

{
  "material_id": 202,
  "sequence": 10,
  "quantity": 2.5,
  "quantity_formula": null,
  "uom": "KG",
  "dependency_rule": "COLOR='Blue'",
  "is_critical": true,
  "is_optional": false,
  "scrap_percent": 2,
  "notes": "Blue leather sheet"
}
```

---

## CONFIGURATIONS Endpoints

### 1. Create BOM Configuration
```
POST /api/v1/config/configurations/
Authorization: Bearer {token}

{
  "product_id": 101,
  "configuration_code": "BAG-RED-L-LEATHER-YKK",
  "configuration_name": "Red Large with Leather Lining & YKK Zipper",
  "description": "Premium red bag",
  "configuration_data": {
    "COLOR": "Red",
    "SIZE": "Large",
    "LINING": "Leather",
    "ZIPPER_TYPE": "YKK"
  },
  "is_active": true
}

Response: 200 OK
{
  "id": 12,
  "product_id": 101,
  "configuration_code": "BAG-RED-L-LEATHER-YKK",
  "configuration_data": {...},
  "created_at": "2024-01-01T00:00:00"
}
```

### 2. List Configurations
```
GET /api/v1/config/configurations/?product_id=101&is_active=true&skip=0&limit=100
Authorization: Bearer {token}

Response: 200 OK
[
  {
    "id": 12,
    "configuration_code": "BAG-RED-L-LEATHER-YKK",
    "product_id": 101,
    "configuration_name": "Red Large...",
    "is_active": true
  }
]
```

### 3. Get Configuration Details
```
GET /api/v1/config/configurations/{config_id}
Authorization: Bearer {token}

Response: 200 OK
{
  "id": 12,
  "product_id": 101,
  "configuration_code": "BAG-RED-L-LEATHER-YKK",
  "configuration_data": {
    "COLOR": "Red",
    "SIZE": "Large",
    "LINING": "Leather",
    "ZIPPER_TYPE": "YKK"
  },
  "created_at": "2024-01-01T00:00:00"
}
```

---

## CONFIGURATION BOM GENERATION Endpoints

### 1. Generate Configuration BOM
```
POST /api/v1/config/configuration-bom/generate/
Authorization: Bearer {token}

{
  "product_id": 101,
  "super_bom_id": 1,
  "configuration_id": 12,
  "order_id": 1001
}

Response: 200 OK
{
  "id": 50,
  "configuration_id": 12,
  "super_bom_id": 1,
  "generated_bom_number": "SB-BAG-PREMIUM-BAG-RED-L-LEATHER-YKK",
  "status": "Generated",
  "generation_date": "2024-01-01T12:00:00",
  "order_id": 1001,
  "components": [
    {
      "id": 1,
      "material_id": 201,
      "sequence": 10,
      "quantity": 2.5,
      "uom": "KG",
      "unit_cost": 150,
      "extended_cost": 375,
      "notes": "Red leather - matches COLOR='Red'"
    },
    {
      "id": 2,
      "material_id": 302,
      "sequence": 20,
      "quantity": 1.0,
      "uom": "KG",
      "unit_cost": 80,
      "extended_cost": 80,
      "notes": "Leather lining - matches LINING='Leather'"
    },
    {
      "id": 3,
      "material_id": 402,
      "sequence": 30,
      "quantity": 1.0,
      "uom": "PC",
      "unit_cost": 25,
      "extended_cost": 25,
      "notes": "YKK zipper - matches ZIPPER_TYPE='YKK'"
    },
    {
      "id": 4,
      "material_id": 501,
      "sequence": 40,
      "quantity": 1.0,
      "uom": "SET",
      "unit_cost": 15,
      "extended_cost": 15,
      "notes": "Double strap - matches SIZE='Large'"
    }
  ]
}
```

### 2. Get Configuration BOM
```
GET /api/v1/config/configuration-bom/{config_bom_id}
Authorization: Bearer {token}

Response: 200 OK
{
  "id": 50,
  "generated_bom_number": "SB-BAG-PREMIUM-BAG-RED-L-LEATHER-YKK",
  "status": "Generated",
  "components": [...]
}
```

---

## Dependency Rule Examples

### Simple Rules
```
COLOR='Red'                         # Exact match
ENGINE_TYPE='DIESEL'                # String equality
WATERPROOF='Yes'                    # Boolean-like string
```

### Boolean Logic
```
COLOR='Red' OR COLOR='Blue'         # Option one or the other
SIZE='Large' AND WATERPROOF='Yes'   # Both conditions required
LINING='Cotton' OR LINING IS NULL   # Cotton or default
```

### Comparison Operators
```
COMPARTMENTS >= 3                   # Equal or greater
POCKET_COUNT > 2                    # Greater than
SIZE != 'Small'                      # Not equal
```

### Complex Rules
```
(COLOR='Red' OR COLOR='Blue') AND SIZE='Large'
ZIPPER_TYPE IN ('YKK', 'Heavy-Duty')
MATERIAL='Leather' AND (COLOR='Red' OR COLOR='Black')
COMPARTMENTS * 2 + 1                # Quantity formulas
```

---

## Quantity Formula Examples

### Fixed Quantities
```
"quantity": 2.5                     # Just use the number
```

### Formula-Based
```
"quantity_formula": "COMPARTMENTS * 2"          # 3 → 6
"quantity_formula": "POCKET_COUNT * 0.5"        # 4 → 2
"quantity_formula": "SIZE_NUMBER * 1.5"         # 3 → 4.5
"quantity_formula": "LAYERS + 1"                # 2 → 3
```

---

## Standard HTTP Status Codes

| Code | Meaning | Example |
|------|---------|---------|
| 200 | Success | Characteristic created |
| 201 | Created | New resource created |
| 400 | Bad Request | Invalid configuration |
| 401 | Unauthorized | Invalid token |
| 404 | Not Found | Configuration not found |
| 409 | Conflict | Duplicate char code |
| 500 | Server Error | Internal error |

---

## Common Error Responses

### Duplicate Characteristic Code
```json
{
  "detail": "Characteristic code already exists"
}
```

### Product Not Configurable
```json
{
  "detail": "Material is not marked as configurable"
}
```

### Configuration and Super BOM Mismatch
```json
{
  "detail": "Configuration and Super BOM must belong to the same product"
}
```

### Missing Authorization
```json
{
  "detail": "Not authenticated"
}
```

---

## Performance Tips

1. **Use Pagination**
   ```
   GET /api/v1/config/characteristics/?skip=0&limit=100
   ```

2. **Filter by Status**
   ```
   GET /api/v1/config/super-bom/?status=Active
   ```

3. **Batch Component Creation**
   - Create Super BOM with all components in one request

4. **Cache Configuration Values**
   - Don't fetch characteristic values repeatedly

---

## Complete Workflow Example

```powershell
# 1. Login
$creds = @{ username = "admin@test.com"; password = "admin123" }
$response = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/auth/login" `
    -Method POST -Body $creds -ContentType "application/x-www-form-urlencoded"
$token = $response.access_token
$headers = @{ Authorization = "Bearer $token" }

# 2. Create Characteristic
$charData = @{
    char_code = "COLOR"
    char_name = "Color"
    data_type = "String"
    is_mandatory = $true
} | ConvertTo-Json

$char = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/config/characteristics/" `
    -Method POST -Headers $headers -Body $charData
$charId = $char.id

# 3. Add Value
$valueData = @{
    value_code = "Red"
    value_description = "Red Color"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:8000/api/v1/config/characteristics/$charId/values/" `
    -Method POST -Headers $headers -Body $valueData

# 4. Create Super BOM
$bomData = @{
    product_id = 101
    super_bom_number = "SB-TEST"
    components = @(
        @{
            material_id = 201
            sequence = 10
            quantity = 2.5
            dependency_rule = "COLOR='Red'"
        }
    )
} | ConvertTo-Json -Depth 10

$bom = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/config/super-bom/" `
    -Method POST -Headers $headers -Body $bomData
$bomId = $bom.id

# 5. Create Configuration
$configData = @{
    product_id = 101
    configuration_code = "CFG-RED-001"
    configuration_data = @{ COLOR = "Red" }
} | ConvertTo-Json

$config = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/config/configurations/" `
    -Method POST -Headers $headers -Body $configData
$configId = $config.id

# 6. Generate BOM
$genData = @{
    product_id = 101
    super_bom_id = $bomId
    configuration_id = $configId
} | ConvertTo-Json

$generatedBom = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/config/configuration-bom/generate/" `
    -Method POST -Headers $headers -Body $genData

Write-Host "Generated BOM: $($generatedBom.generated_bom_number)"
Write-Host "Components: $($generatedBom.components.Count)"
```
