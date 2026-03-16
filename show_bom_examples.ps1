#!/usr/bin/env powershell
# Advanced Multi-Level BOM Examples

$ApiUrl = "http://localhost:8000/api/v1"

# Login
$loginBody = "username=admin@test.com&password=admin123"
$loginResp = Invoke-RestMethod -Uri "$ApiUrl/auth/login" -Method POST -Body $loginBody -ContentType "application/x-www-form-urlencoded"
$token = $loginResp.access_token
$headers = @{ Authorization = "Bearer $token"; "Content-Type" = "application/json" }

Write-Host ""
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host "MULTI-LEVEL BOM EXAMPLES WITH 3+ COMPONENT LINES" -ForegroundColor Green
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host ""

# Example 1: Create SF with MULTIPLE component lines
Write-Host "EXAMPLE 1: Semi-Finished with Multiple Raw Material Lines" -ForegroundColor Yellow
Write-Host "---" -ForegroundColor Gray

$sf1 = @{
    bom_number = "SF-MULTI-COMPONENT"
    revision = "A"
    bom_name = "Multi-Component Assembly"
    material_id = 4
    bom_type = "Manufacturing"
    status = "Active"
    output_qty = 10
    output_uom = "PC"
    process_scrap_percent = 2.5
    notes = "Assembly with multiple different materials"
    components = @(
        @{ component_id = 6; sequence = 10; quantity = 1.5; uom = "KG"; scrap_percent = 2; notes = "Primary plastic" },
        @{ component_id = 2; sequence = 20; quantity = 0.5; uom = "KG"; scrap_percent = 1; notes = "Secondary material" }
    )
} | ConvertTo-Json

try {
    $sf1Result = Invoke-RestMethod -Uri "$ApiUrl/bom/" -Method POST -Headers $headers -Body $sf1
    Write-Host "Created: SF BOM ID $($sf1Result.id) - $($sf1Result.bom_name)" -ForegroundColor Green
    Write-Host "  Components: $($sf1Result.component_count) lines" -ForegroundColor Gray
} catch {
    Write-Host "Note: BOM may already exist - checking existing..." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "EXAMPLE 2: Viewing Existing 3-Level BOM Tree" -ForegroundColor Yellow
Write-Host "---" -ForegroundColor Gray

$tree3Level = Invoke-RestMethod -Uri "$ApiUrl/bom/3/tree" -Method GET -Headers $headers

Write-Host "BOM Tree for: FG-PRODUCT-001-BOM (ID: 3)" -ForegroundColor Green
Write-Host "Level 0 (Root): $($tree3Level.material_name) (Qty: $($tree3Level.quantity) $($tree3Level.uom))" -ForegroundColor White
Write-Host "   Unit Cost: `$$($tree3Level.unit_cost) | Extended Cost: `$$($tree3Level.extended_cost)" -ForegroundColor Cyan

if ($tree3Level.children -and $tree3Level.children.Count -gt 0) {
    foreach ($child in $tree3Level.children) {
        Write-Host ""
        Write-Host "  Level 1: $($child.material_name) (Qty: $($child.quantity) $($child.uom))" -ForegroundColor Yellow
        Write-Host "     Unit Cost: `$$($child.unit_cost) | Extended: `$$($child.extended_cost) | Scrap: $($child.scrap_percent)%" -ForegroundColor Gray
        
        if ($child.children -and $child.children.Count -gt 0) {
            foreach ($grandchild in $child.children) {
                Write-Host ""
                Write-Host "    Level 2: $($grandchild.material_name) (Qty: $($grandchild.quantity) $($grandchild.uom))" -ForegroundColor Cyan
                Write-Host "       Unit Cost: `$$($grandchild.unit_cost) | Extended: `$$($grandchild.extended_cost) | Scrap: $($grandchild.scrap_percent)%" -ForegroundColor Gray
                
                if ($grandchild.children -and $grandchild.children.Count -gt 0) {
                    foreach ($greatgrandchild in $grandchild.children) {
                        Write-Host ""
                        Write-Host "      Level 3: $($greatgrandchild.material_name) (Qty: $($greatgrandchild.quantity) $($greatgrandchild.uom))" -ForegroundColor Magenta
                        Write-Host "         Unit Cost: `$$($greatgrandchild.unit_cost) | Extended: `$$($greatgrandchild.extended_cost)" -ForegroundColor Gray
                    }
                }
            }
        }
    }
}

Write-Host ""
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host "COST ROLL-UP ANALYSIS" -ForegroundColor Green
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Total Cost Path:" -ForegroundColor Yellow
Write-Host "  Raw Material: RM-PLASTIC-001 = `$10/KG" -ForegroundColor White

$rmQty = [math]::Round($tree3Level.children[0].children[0].quantity, 2)
$rmCost = [math]::Round($tree3Level.children[0].children[0].extended_cost, 2)
$sfCost = [math]::Round($tree3Level.children[0].extended_cost, 2)
$fgCost = [math]::Round($tree3Level.extended_cost, 2)

Write-Host "  Quantity down the tree: $rmQty KG" -ForegroundColor Gray
Write-Host "  RM Total Cost: `$$rmCost" -ForegroundColor Green
Write-Host ""
Write-Host "  SF Material used by FG: SF-MOLDED-001 @ `$25/PC with 2% scrap" -ForegroundColor White
Write-Host "  SF Extended Cost: `$$sfCost" -ForegroundColor Green
Write-Host ""
Write-Host "  Final Product Cost: `$$fgCost" -ForegroundColor Green

Write-Host ""
Write-Host "==============================================" -ForegroundColor Cyan
