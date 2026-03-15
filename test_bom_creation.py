#!/usr/bin/env python3
"""Test script to verify BOM creation workflow"""

import requests
import json
from datetime import datetime

BASE_URL = "http://localhost:8000"
API_URL = f"{BASE_URL}/api/v1"

# Step 1: Login
print("🔐 Step 1: Login")
login_response = requests.post(
    f"{API_URL}/auth/login",
    data={
        "username": "admin@test.com",
        "password": "admin123"
    }
)

if login_response.status_code != 200:
    print(f"❌ Login failed: {login_response.text}")
    exit(1)

token = login_response.json().get("access_token")
print(f"✅ Logged in, token: {token[:20]}...")

headers = {"Authorization": f"Bearer {token}"}

# Step 2: Create Raw Material
print("\n📦 Step 2: Create Raw Material (RM)")
rm_data = {
    "code": "RM-PLASTIC-001",
    "name": "Plastic Resin Base",
    "material_type": "RM",
    "category": "Raw Material",
    "base_uom": "KG",
    "standard_cost": 10.0,
}

rm_response = requests.post(f"{API_URL}/materials", json=rm_data, headers=headers)
if rm_response.status_code not in [200, 201]:
    print(f"❌ Material creation failed: {rm_response.text}")
    exit(1)

rm = rm_response.json()
print(f"✅ Created RM: {rm['code']} (ID: {rm['id']})")

# Step 3: Create Semi-Finished Material with RM as component
print("\n📦 Step 3: Create Semi-Finished Material (SF) with RM component")
sf_data = {
    "code": "SF-MOLDED-001",
    "name": "Molded Plastic Part",
    "material_type": "SF",
    "category": "Semi-Finished",
    "base_uom": "PC",
    "standard_cost": 25.0,
}

sf_response = requests.post(f"{API_URL}/materials", json=sf_data, headers=headers)
if sf_response.status_code not in [200, 201]:
    print(f"❌ SF material creation failed: {sf_response.text}")
    exit(1)

sf = sf_response.json()
print(f"✅ Created SF: {sf['code']} (ID: {sf['id']})")

# Now create BOM for SF with RM as component
print("\n🏗️  Step 4: Create BOM for SF with RM component")
bom_data = {
    "bom_number": "SF-MOLDED-001-BOM",
    "revision": "A",
    "bom_name": "Molded Plastic Part BOM",
    "material_id": sf['id'],
    "output_qty": 1.0,
    "output_uom": "PC",
    "components": [
        {
            "component_id": rm['id'],
            "sequence": 10,
            "quantity": 5.0,
            "uom": "KG",
            "scrap_percent": 2.0,
            "is_optional": False
        }
    ]
}

print(f"Sending BOM data: {json.dumps(bom_data, indent=2)}")

bom_response = requests.post(f"{API_URL}/bom", json=bom_data, headers=headers)
print(f"Response status: {bom_response.status_code}")
print(f"Response body: {bom_response.text}")

if bom_response.status_code not in [200, 201]:
    print(f"❌ SF BOM creation failed!")
    # Print error details
    if bom_response.json().get('detail'):
        print(f"   Error: {bom_response.json()['detail']}")
    exit(1)

sf_bom = bom_response.json()
print(f"✅ Created SF BOM: {sf_bom['bom_number']} (ID: {sf_bom['id']})")

# Step 5: Create Finished Good with SF as component
print("\n📦 Step 5: Create Finished Good (FG) with SF component")
fg_data = {
    "code": "FG-PRODUCT-001",
    "name": "Final Product Assembly",
    "material_type": "FG",
    "category": "Finished Good",
    "base_uom": "PC",
    "standard_cost": 50.0,
}

fg_response = requests.post(f"{API_URL}/materials", json=fg_data, headers=headers)
if fg_response.status_code not in [200, 201]:
    print(f"❌ FG material creation failed: {fg_response.text}")
    exit(1)

fg = fg_response.json()
print(f"✅ Created FG: {fg['code']} (ID: {fg['id']})")

# Create BOM for FG with SF as component
print("\n🏗️  Step 6: Create BOM for FG with SF component")
fg_bom_data = {
    "bom_number": "FG-PRODUCT-001-BOM",
    "revision": "A",
    "bom_name": "Final Product Assembly BOM",
    "material_id": fg['id'],
    "output_qty": 1.0,
    "output_uom": "PC",
    "components": [
        {
            "component_id": sf['id'],
            "sequence": 10,
            "quantity": 2.0,
            "uom": "PC",
            "scrap_percent": 1.0,
            "is_optional": False
        }
    ]
}

print(f"Sending FG BOM data: {json.dumps(fg_bom_data, indent=2)}")

fg_bom_response = requests.post(f"{API_URL}/bom", json=fg_bom_data, headers=headers)
print(f"Response status: {fg_bom_response.status_code}")
print(f"Response body: {fg_bom_response.text}")

if fg_bom_response.status_code not in [200, 201]:
    print(f"❌ FG BOM creation failed!")
    if fg_bom_response.json().get('detail'):
        print(f"   Error: {fg_bom_response.json()['detail']}")
    exit(1)

fg_bom = fg_bom_response.json()
print(f"✅ Created FG BOM: {fg_bom['bom_number']} (ID: {fg_bom['id']})")

# Step 7: Retrieve and display BOMs
print("\n📋 Step 7: Retrieve created BOMs")
bom_list_response = requests.get(f"{API_URL}/bom", headers=headers)
if bom_list_response.status_code == 200:
    boms = bom_list_response.json()
    print(f"✅ Retrieved {len(boms)} BOM(s):")
    for bom in boms[-2:]:  # Show last 2
        print(f"   - {bom['bom_number']} Rev {bom['revision']}: {bom['bom_name']}")
else:
    print(f"❌ Failed to retrieve BOMs: {bom_list_response.text}")

print("\n" + "="*50)
print("✅ BOM CREATION TEST COMPLETED SUCCESSFULLY!")
print("="*50)
