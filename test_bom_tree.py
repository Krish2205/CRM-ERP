#!/usr/bin/env python3
"""Simple test to verify BOM tree endpoint"""

import requests
import json

BASE_URL = "http://localhost:8000"
API_URL = f"{BASE_URL}/api/v1"

# Login
login_response = requests.post(
    f"{API_URL}/auth/login",
    data={"username": "admin@test.com", "password": "admin123"}
)
token = login_response.json()["access_token"]
headers = {"Authorization": f"Bearer {token}"}

# Get BOM tree for BOM ID 3 (FG-PRODUCT-001)
print("🌳 Getting BOM tree for BOM ID 3")
tree_response = requests.get(f"{API_URL}/bom/3/tree", headers=headers)

if tree_response.status_code == 200:
    tree = tree_response.json()
    print(f"✅ BOM Tree retrieved:")
    print(f"   Material: {tree.get('material_code')}")
    print(f"   Type: {tree.get('material_type')}")
    print(f"   Quantity: {tree.get('quantity')} {tree.get('uom')}")
    print(f"   Level: {tree.get('level')}")
    print(f"   Children: {len(tree.get('children', []))} items")
    for i, child in enumerate(tree.get('children', [])[:5]):
        print(f"     {i+1}. {child.get('material_code')}: {child.get('quantity')} {child.get('uom')}")
else:
    print(f"❌ Failed to get BOM tree: {tree_response.status_code}")
    print(f"   {tree_response.text}")
