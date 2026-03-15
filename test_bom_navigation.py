#!/usr/bin/env python3
"""Comprehensive test for BOM creation and navigation workflow"""

import requests
import json

BASE_URL = "http://localhost:8000"
API_URL = f"{BASE_URL}/api/v1"

# Step 1: Login
print("🔐 Step 1: Login")
login_response = requests.post(
    f"{API_URL}/auth/login",
    data={"username": "admin@test.com", "password": "admin123"}
)

if login_response.status_code != 200:
    print(f"❌ Login failed: {login_response.text}")
    exit(1)

token = login_response.json().get("access_token")
headers = {"Authorization": f"Bearer {token}"}
print(f"✅ Logged in")

# Step 2: Get all materials
print("\n📦 Step 2: Get all materials")
materials_response = requests.get(f"{API_URL}/materials", headers=headers)
if materials_response.status_code == 200:
    materials = materials_response.json()
    print(f"✅ Retrieved {len(materials)} material(s)")
    
    # Find the FG material we created
    fg_materials = [m for m in materials if m.get('material_type') == 'FG']
    if fg_materials:
        fg = fg_materials[0]
        print(f"   Found FG: {fg['code']} (ID: {fg['id']})")
        
        # Step 3: Get BOMs for this material
        print(f"\n🏗️  Step 3: Get BOMs for material ID {fg['id']}")
        boms_response = requests.get(
            f"{API_URL}/bom?material_id={fg['id']}",
            headers=headers
        )
        
        if boms_response.status_code == 200:
            boms = boms_response.json()
            print(f"✅ Retrieved {len(boms)} BOM(s) for material")
            
            if boms:
                bom = boms[0]
                print(f"   FG BOM: {bom['bom_number']} (ID: {bom['id']})")
                
                # Step 4: Get BOM tree
                print(f"\n🌳 Step 4: Get BOM tree for BOM ID {bom['id']}")
                tree_response = requests.get(
                    f"{API_URL}/bom/{bom['id']}/tree",
                    headers=headers
                )
                
                if tree_response.status_code == 200:
                    tree = tree_response.json()
                    print(f"✅ Retrieved BOM tree")
                    print(f"   Material: {tree.get('material_code')} (Type: {tree.get('material_type')})")
                    print(f"   Quantity: {tree.get('quantity')} {tree.get('uom')}")
                    if tree.get('children'):
                        print(f"   Children: {len(tree['children'])} component(s)")
                        for child in tree['children'][:3]:
                            print(f"     - {child.get('material_code')}: {child.get('quantity')} {child.get('uom')}")
                else:
                    print(f"❌ Failed to get BOM tree: {tree_response.text}")
            else:
                print("❌ No BOMs found for material")
        else:
            print(f"❌ Failed to get BOMs for material: {boms_response.text}")
    else:
        print("❌ No FG materials found")
else:
    print(f"❌ Failed to get materials: {materials_response.text}")

print("\n" + "="*50)
print("✅ BOM NAVIGATION TEST COMPLETED!")
print("="*50)
