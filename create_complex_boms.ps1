# Create Complex Multi-Level BOM Structure
param($ApiUrl = "http://localhost:8000/api/v1")

# Login
$loginBody = "username=admin@test.com&password=admin123"
$loginResp = Invoke-RestMethod -Uri "$ApiUrl/auth/login" -Method POST -Body $loginBody -ContentType "application/x-www-form-urlencoded"
$token = $loginResp.access_token
$headers = @{ Authorization = "Bearer $token"; "Content-Type" = "application/json" }

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "🏗️  CREATING MULTI-LEVEL BOM STRUCTURE" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# BOM 1: Circuit Board (Semi-Finished) - Uses Raw Material
Write-Host "📦 Creating: Circuit Board Assembly (SF)" -ForegroundColor Yellow
$sf1 = @{
    bom_number = "SF-CIRCUIT-001"
    revision = "A"
    bom_name = "Circuit Board Assembly"
    material_id = 7
    bom_type = "Manufacturing"
    status = "Active"
    output_qty = 1
    output_uom = "PC"
    process_scrap_percent = 3
    notes = "PCB with components"
    components = @(
        @{ component_id = 6; sequence = 10; quantity = 0.5; uom = "KG"; scrap_percent = 1; notes = "PCB substrate" }
    )
} | ConvertTo-Json

$sf1Result = Invoke-RestMethod -Uri "$ApiUrl/bom/" -Method POST -Headers $headers -Body $sf1
Write-Host "   ✅ ID: $($sf1Result.id) - $($sf1Result.bom_name)" -ForegroundColor Green
Write-Host ""

# BOM 2: Housing (Semi-Finished) - Uses Raw Material
Write-Host "📦 Creating: Plastic Housing Assembly (SF)" -ForegroundColor Yellow
$sf2 = @{
    bom_number = "SF-HOUSING-001"
    revision = "A"
    bom_name = "Plastic Housing Assembly"
    material_id = 7
    bom_type = "Manufacturing"
    status = "Active"
    output_qty = 1
    output_uom = "PC"
    process_scrap_percent = 2.5
    notes = "Molded plastic enclosure"
    components = @(
        @{ component_id = 6; sequence = 10; quantity = 1.2; uom = "KG"; scrap_percent = 5; notes = "Plastic resin" }
    )
} | ConvertTo-Json

$sf2Result = Invoke-RestMethod -Uri "$ApiUrl/bom/" -Method POST -Headers $headers -Body $sf2
Write-Host "   ✅ ID: $($sf2Result.id) - $($sf2Result.bom_name)" -ForegroundColor Green
Write-Host ""

# BOM 3: Electronic Device - Uses Multiple Semi-Finished Items
Write-Host "📦 Creating: Complete Electronic Device (FG)" -ForegroundColor Yellow
$fg1 = @{
    bom_number = "FG-ELECTRONICS-DEVICE"
    revision = "A"
    bom_name = "Smart Electronic Device v2.0"
    material_id = 8
    bom_type = "Manufacturing"
    status = "Active"
    output_qty = 1
    output_uom = "PC"
    process_scrap_percent = 1
    batch_size = 100
    drawing_number = "DRW-FG-001"
    drawing_revision = "A1"
    setup_time_hours = 2.5
    cycle_time_hours = 4.5
    notes = "Premium electronic device - 3 level hierarchy"
    components = @(
        @{ component_id = 7; sequence = 10; quantity = 1; uom = "PC"; scrap_percent = 1; notes = "Circuit board module"; is_critical = $true }
        @{ component_id = 7; sequence = 20; quantity = 1; uom = "PC"; scrap_percent = 2; notes = "Housing enclosure" }
        @{ component_id = 6; sequence = 30; quantity = 0.1; uom = "KG"; scrap_percent = 0; notes = "Packing material" }
    )
} | ConvertTo-Json

$fg1Result = Invoke-RestMethod -Uri "$ApiUrl/bom/" -Method POST -Headers $headers -Body $fg1
Write-Host "   ✅ ID: $($fg1Result.id) - $($fg1Result.bom_name)" -ForegroundColor Green
Write-Host ""

# Display Summary
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "✨ Multi-Level BOMs Created Successfully!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "📊 BOM Hierarchy:" -ForegroundColor Cyan
Write-Host "   Level 0 (Finished Good):" -ForegroundColor White
Write-Host "   └─ FG-ELECTRONICS-DEVICE (ID: $($fg1Result.id))" -ForegroundColor Green
Write-Host ""
Write-Host "   Level 1 (Semi-Finished Components):" -ForegroundColor White
Write-Host "   ├─ SF-CIRCUIT-001 (ID: $($sf1Result.id))" -ForegroundColor Green
Write-Host "   └─ SF-HOUSING-001 (ID: $($sf2Result.id))" -ForegroundColor Green
Write-Host ""
Write-Host "   Level 2 (Raw Materials):" -ForegroundColor White
Write-Host "   └─ RM-PLASTIC-001 (ID: 6) - Referenced by both SF BOMs" -ForegroundColor Green
Write-Host ""

# Display BOM Tree
Write-Host "📊 Viewing BOM Tree for Final Product..." -ForegroundColor Cyan
Write-Host ""
$tree = Invoke-RestMethod -Uri "$ApiUrl/bom/$($fg1Result.id)/tree" -Method GET -Headers $headers
Write-Host $tree | ConvertTo-Json -Depth 5
