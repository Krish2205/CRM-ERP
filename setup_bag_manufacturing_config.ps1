#!/usr/bin/env powershell
<#
.SYNOPSIS
    Setup script for Configurable Manufacturing ERP - Bag Manufacturing Example
    
.DESCRIPTION
    This script demonstrates how to set up a complete configurable BOM system
    for a bag manufacturing company using the new characteristics and configuration system.
    
.NOTES
    - Requires running backend server on localhost:8000
    - Previous login credentials required (admin@test.com / admin123)
#>

param(
    [string]$BaseUrl = "http://localhost:8000/api/v1",
    [string]$Username = "admin@test.com",
    [string]$Password = "admin123"
)

# Color output
function Write-Success { Write-Host $args -ForegroundColor Green }
function Write-Error { Write-Host $args -ForegroundColor Red }
function Write-Info { Write-Host $args -ForegroundColor Cyan }
function Write-Warning { Write-Host $args -ForegroundColor Yellow }

Write-Info "==========================================="
Write-Info "Bag Manufacturing Configuration Setup"
Write-Info "==========================================="

# Step 1: Login and get token
Write-Info "`n[STEP 1] Authenticating..."
$loginBody = "username=$Username&password=$Password"
try {
    $loginResponse = Invoke-RestMethod -Uri "$BaseUrl/auth/login" -Method POST -Body $loginBody -ContentType "application/x-www-form-urlencoded"
    $token = $loginResponse.access_token
    $headers = @{ Authorization = "Bearer $token"; "Content-Type" = "application/json" }
    Write-Success "✓ Authentication successful"
} catch {
    Write-Error "✗ Authentication failed: $_"
    exit 1
}

# Step 2: Create Characteristics
Write-Info "`n[STEP 2] Creating Characteristics..."

$characteristics = @(
    @{
        char_code = "COLOR"
        char_name = "Color"
        data_type = "String"
        unit = $null
        description = "Bag color"
        is_mandatory = $true
    },
    @{
        char_code = "SIZE"
        char_name = "Size"
        data_type = "String"
        unit = $null
        description = "Bag size"
        is_mandatory = $true
    },
    @{
        char_code = "MATERIAL_TYPE"
        char_name = "Material Type"
        data_type = "String"
        unit = $null
        description = "Outer material of the bag"
        is_mandatory = $true
    },
    @{
        char_code = "LINING"
        char_name = "Lining Material"
        data_type = "String"
        unit = $null
        description = "Inner lining material"
        is_mandatory = $false
    },
    @{
        char_code = "ZIPPER_TYPE"
        char_name = "Zipper Type"
        data_type = "String"
        unit = $null
        description = "Type of zipper/closure"
        is_mandatory = $false
    }
)

$characteristicIds = @{}
foreach ($char in $characteristics) {
    try {
        $response = Invoke-RestMethod -Uri "$BaseUrl/config/characteristics/" `
            -Method POST `
            -Headers $headers `
            -Body ($char | ConvertTo-Json)
        $characteristicIds[$char.char_code] = $response.id
        Write-Success "  ✓ Created characteristic: $($char.char_name) (ID: $($response.id))"
    } catch {
        Write-Warning "  ~ Characteristic $($char.char_code) may already exist"
    }
}

# Step 3: Add Characteristic Values
Write-Info "`n[STEP 3] Adding Characteristic Values..."

$values = @{
    "COLOR" = @("Red", "Blue", "Black", "Beige", "White")
    "SIZE" = @("Small", "Medium", "Large", "XL")
    "MATERIAL_TYPE" = @("Nylon", "Canvas", "Leather", "Polyester")
    "LINING" = @("Cotton", "Polyester", "Nylon", "Leather")
    "ZIPPER_TYPE" = @("Standard", "Heavy-Duty", "YKK", "Waterproof")
}

foreach ($charCode in $values.Keys) {
    $charId = $characteristicIds[$charCode]
    if (-not $charId) {
        Write-Warning "  ~ Skipping values for $charCode (characteristic not found)"
        continue
    }
    
    $sortOrder = 0
    foreach ($valueCode in $values[$charCode]) {
        try {
            $valueData = @{
                value_code = $valueCode
                value_description = $valueCode
                sort_order = $sortOrder
                is_default = ($sortOrder -eq 0)
                is_active = $true
            }
            
            Invoke-RestMethod -Uri "$BaseUrl/config/characteristics/$charId/values/" `
                -Method POST `
                -Headers $headers `
                -Body ($valueData | ConvertTo-Json) | Out-Null
            
            Write-Success "    ✓ Added value: $valueCode for $charCode"
            $sortOrder++
        } catch {
            Write-Warning "    ~ Value $valueCode may already exist"
        }
    }
}

# Step 4: Create/Get Configurable Product (Bag)
Write-Info "`n[STEP 4] Setting up Configurable Product..."

# Get or create the bag material
$bagMaterial = @{
    code = "FG-BAG-PREMIUM"
    name = "Premium Leather Bag"
    material_type = "FG"
    category = "Bags"
    base_uom = "PC"
    standard_cost = 500
    is_configurable = $true
}

try {
    # First check if it exists
    $allMaterials = Invoke-RestMethod -Uri "$BaseUrl/materials/?code=FG-BAG-PREMIUM" -Method GET -Headers $headers
    if ($allMaterials.Count -gt 0) {
        $bagId = $allMaterials[0].id
        Write-Success "  ✓ Using existing bag material (ID: $bagId)"
    } else {
        throw "Not found"
    }
} catch {
    try {
        $response = Invoke-RestMethod -Uri "$BaseUrl/materials/" `
            -Method POST `
            -Headers $headers `
            -Body ($bagMaterial | ConvertTo-Json)
        $bagId = $response.id
        Write-Success "  ✓ Created configurable bag material (ID: $bagId)"
    } catch {
        Write-Error "  ✗ Failed to create bag material: $_"
    }
}

# Step 5: Link Characteristics to Product
Write-Info "`n[STEP 5] Linking Characteristics to Product..."

$requiredChars = @("COLOR", "SIZE", "MATERIAL_TYPE", "LINING", "ZIPPER_TYPE")
foreach ($charCode in $requiredChars) {
    $charId = $characteristicIds[$charCode]
    if (-not $charId) { continue }
    
    try {
        $productCharData = @{
            product_id = $bagId
            char_id = $charId
            is_required = ($charCode -in @("COLOR", "SIZE", "MATERIAL_TYPE"))
            allow_multiple_values = $false
            sequence = $requiredChars.IndexOf($charCode)
        }
        
        Invoke-RestMethod -Uri "$BaseUrl/config/product-characteristics/" `
            -Method POST `
            -Headers $headers `
            -Body ($productCharData | ConvertTo-Json) | Out-Null
        
        Write-Success "  ✓ Linked characteristic: $charCode"
    } catch {
        Write-Warning "  ~ Characteristic link for $charCode may already exist"
    }
}

# Step 6: Create Raw Materials for Components
Write-Info "`n[STEP 6] Creating Raw Materials (Components)..."

$components = @(
    @{ code = "RM-LEATHER-RED"; name = "Red Leather Sheet"; type = "RM"; cost = 150 }
    @{ code = "RM-LEATHER-BLUE"; name = "Blue Leather Sheet"; type = "RM"; cost = 150 }
    @{ code = "RM-LEATHER-BLACK"; name = "Black Leather Sheet"; type = "RM"; cost = 150 }
    @{ code = "RM-LINING-COTTON"; name = "Cotton Lining Fabric"; type = "RM"; cost = 20 }
    @{ code = "RM-LINING-LEATHER"; name = "Leather Lining"; type = "RM"; cost = 80 }
    @{ code = "RM-ZIPPER-STD"; name = "Standard Zipper"; type = "RM"; cost = 10 }
    @{ code = "RM-ZIPPER-YKK"; name = "YKK Heavy-Duty Zipper"; type = "RM"; cost = 25 }
    @{ code = "RM-STRAP-DOUBLE"; name = "Double Strap Assembly"; type = "RM"; cost = 15 }
    @{ code = "RM-STRAP-SINGLE"; name = "Single Strap Assembly"; type = "RM"; cost = 8 }
)

$componentIds = @{}
foreach ($comp in $components) {
    try {
        $response = Invoke-RestMethod -Uri "$BaseUrl/materials/" `
            -Method POST `
            -Headers $headers `
            -Body (@{
                code = $comp.code
                name = $comp.name
                material_type = $comp.type
                category = "Bag Components"
                base_uom = "PC"
                standard_cost = $comp.cost
                is_active = $true
            } | ConvertTo-Json)
        
        $componentIds[$comp.code] = $response.id
        Write-Success "  ✓ Created component: $($comp.name) (ID: $($response.id))"
    } catch {
        Write-Warning "  ~ Component $($comp.code) may already exist"
    }
}

# Step 7: Create Super BOM
Write-Info "`n[STEP 7] Creating Super BOM..."

$superBomData = @{
    product_id = $bagId
    super_bom_number = "SB-BAG-PREMIUM-V1"
    version = "1.0"
    description = "Premium Leather Bag - All possible variants"
    status = "Active"
    components = @(
        @{
            material_id = $componentIds["RM-LEATHER-RED"]
            sequence = 10
            quantity = 2.5
            uom = "KG"
            dependency_rule = "COLOR='Red'"
            is_critical = $true
            scrap_percent = 2
        },
        @{
            material_id = $componentIds["RM-LEATHER-BLUE"]
            sequence = 10
            quantity = 2.5
            uom = "KG"
            dependency_rule = "COLOR='Blue'"
            is_critical = $true
            scrap_percent = 2
        },
        @{
            material_id = $componentIds["RM-LEATHER-BLACK"]
            sequence = 10
            quantity = 2.5
            uom = "KG"
            dependency_rule = "COLOR='Black'"
            is_critical = $true
            scrap_percent = 2
        },
        @{
            material_id = $componentIds["RM-LINING-COTTON"]
            sequence = 20
            quantity = 1.0
            uom = "KG"
            dependency_rule = "LINING='Cotton' OR LINING IS NULL"
            scrap_percent = 1
        },
        @{
            material_id = $componentIds["RM-LINING-LEATHER"]
            sequence = 20
            quantity = 1.0
            uom = "KG"
            dependency_rule = "LINING='Leather'"
            scrap_percent = 1
        },
        @{
            material_id = $componentIds["RM-ZIPPER-STD"]
            sequence = 30
            quantity = 1.0
            uom = "PC"
            dependency_rule = "ZIPPER_TYPE='Standard'"
            scrap_percent = 0
        },
        @{
            material_id = $componentIds["RM-ZIPPER-YKK"]
            sequence = 30
            quantity = 1.0
            uom = "PC"
            dependency_rule = "ZIPPER_TYPE='YKK'"
            scrap_percent = 0
        },
        @{
            material_id = $componentIds["RM-STRAP-DOUBLE"]
            sequence = 40
            quantity = 1.0
            uom = "SET"
            dependency_rule = "SIZE='Large' OR SIZE='XL'"
            scrap_percent = 1
        },
        @{
            material_id = $componentIds["RM-STRAP-SINGLE"]
            sequence = 40
            quantity = 1.0
            uom = "SET"
            dependency_rule = "SIZE='Small' OR SIZE='Medium'"
            scrap_percent = 1
        }
    )
}

try {
    $response = Invoke-RestMethod -Uri "$BaseUrl/config/super-bom/" `
        -Method POST `
        -Headers $headers `
        -Body ($superBomData | ConvertTo-Json -Depth 10)
    
    $superBomId = $response.id
    Write-Success "✓ Created Super BOM: SB-BAG-PREMIUM-V1 (ID: $superBomId)"
    Write-Success "  Components: $($superBomData.components.Count)"
} catch {
    Write-Error "✗ Failed to create Super BOM: $_"
}

# Step 8: Create Test Configurations
Write-Info "`n[STEP 8] Creating Test Configurations..."

$configurations = @(
    @{
        code = "BAG-RED-LARGE-PREMIUM"
        name = "Red Large Bag with Premium Features"
        data = @{
            COLOR = "Red"
            SIZE = "Large"
            MATERIAL_TYPE = "Leather"
            LINING = "Leather"
            ZIPPER_TYPE = "YKK"
        }
    },
    @{
        code = "BAG-BLUE-MEDIUM-BASIC"
        name = "Blue Medium Bag - Basic"
        data = @{
            COLOR = "Blue"
            SIZE = "Medium"
            MATERIAL_TYPE = "Canvas"
            LINING = "Cotton"
            ZIPPER_TYPE = "Standard"
        }
    },
    @{
        code = "BAG-BLACK-SMALL"
        name = "Black Small Bag"
        data = @{
            COLOR = "Black"
            SIZE = "Small"
            MATERIAL_TYPE = "Nylon"
            LINING = "Polyester"
            ZIPPER_TYPE = "Standard"
        }
    }
)

$configIds = @{}
foreach ($config in $configurations) {
    try {
        $configData = @{
            product_id = $bagId
            configuration_code = $config.code
            configuration_name = $config.name
            configuration_data = $config.data
            is_active = $true
        }
        
        $response = Invoke-RestMethod -Uri "$BaseUrl/config/configurations/" `
            -Method POST `
            -Headers $headers `
            -Body ($configData | ConvertTo-Json -Depth 10)
        
        $configIds[$config.code] = $response.id
        Write-Success "  ✓ Created configuration: $($config.name) (ID: $($response.id))"
        Write-Info "    Config data: $(($config.data | ConvertTo-Json -Compress))"
    } catch {
        Write-Warning "  ~ Configuration $($config.code) may already exist: $_"
    }
}

# Step 9: Generate Configuration BOMs
Write-Info "`n[STEP 9] Generating Order-Specific BOMs..."

function Select-Value-From-Hash {
    param($dict, $key)
    foreach ($k in $dict.Keys) {
        if ($k -eq $key) { return $dict[$k] }
    }
    return $null
}

foreach ($config in $configurations) {
    $configId = $configIds[$config.code]
    if (-not $configId) { continue }
    
    try {
        $genData = @{
            product_id = $bagId
            super_bom_id = $superBomId
            configuration_id = $configId
        }
        
        $response = Invoke-RestMethod -Uri "$BaseUrl/config/configuration-bom/generate/" `
            -Method POST `
            -Headers $headers `
            -Body ($genData | ConvertTo-Json)
        
        Write-Success "  ✓ Generated BOM: $($response.generated_bom_number)"
        Write-Info "    Components: $($response.components.Count) | Status: $($response.status)"
        
        # Calculate total cost
        $totalCost = 0
        foreach ($comp in $response.components) {
            $totalCost += $comp.extended_cost
        }
        Write-Info "    Total Cost: $$totalCost"
        
    } catch {
        Write-Error "  ✗ Failed to generate BOM for $($config.code): $_"
    }
}

# Final Summary
Write-Info "`n==========================================="
Write-Success "Setup Complete!"
Write-Info "==========================================="

Write-Info "`nSummary:"
Write-Info "  • Characteristics: $($characteristics.Count)"
Write-Info "  • Raw Materials: $($components.Count)"
Write-Info "  • Super BOM: 1 (with $($superBomData.components.Count) variant components)"
Write-Info "  • Configurations: $($configurations.Count)"
Write-Info "  • Generated BOMs: $($configurations.Count)"

Write-Info "`nNext Steps:"
Write-Info "  1. Review the generated BOMs in the API:"
Write-Info "     GET $BaseUrl/config/configuration-bom/"
Write-Info ""
Write-Info "  2. Create new configurations:"
Write-Info "     POST $BaseUrl/config/configurations/"
Write-Info ""
Write-Info "  3. Generate order-specific BOMs:"
Write-Info "     POST $BaseUrl/config/configuration-bom/generate/"
Write-Info ""
Write-Info "Documentation: Check CONFIGURABLE_MANUFACTURING_SYSTEM.md"
