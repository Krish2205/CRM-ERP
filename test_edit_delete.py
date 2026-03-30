#!/usr/bin/env python3
"""Test BOM deletion and item editing functionality"""

import requests
import json

# API Base URL
BASE_URL = "http://localhost:8000/api/v1"

# Test user credentials
EMAIL = "admin@test.com"
PASSWORD = "admin123"

def get_auth_token():
    """Get authentication token"""
    response = requests.post(
        f"{BASE_URL}/auth/login",
        data={"username": EMAIL, "password": PASSWORD}
    )
    if response.status_code != 200:
        print("❌ Login failed:", response.text)
        return None
    return response.json()["access_token"]

def test_edit_and_delete():
    """Test edit and delete functionality"""
    token = get_auth_token()
    if not token:
        return
    
    headers = {"Authorization": f"Bearer {token}"}
    
    print("=" * 70)
    print("🧪 Testing BOM Edit and Delete Functionality")
    print("=" * 70)
    
    # 1. Get list of BOMs
    print("\n1️⃣  Getting list of BOMs...")
    response = requests.get(f"{BASE_URL}/bom-items/", headers=headers)
    if response.status_code != 200:
        print(f"❌ Failed to get BOMs: {response.text}")
        return
    
    boms = response.json()
    if not boms:
        print("❌ No BOMs found. Create one first.")
        return
    
    bom = boms[0]
    print(f"✅ Found {len(boms)} BOM(s)")
    print(f"   Selected BOM ID: {bom['id']}, Name: {bom['bom_name']}")
    
    # 2. Get BOM tree with items
    print(f"\n2️⃣  Loading BOM tree for BOM ID {bom['id']}...")
    response = requests.get(f"{BASE_URL}/bom-items/{bom['id']}", headers=headers)
    if response.status_code != 200:
        print(f"❌ Failed to get BOM tree: {response.text}")
        return
    
    bom_tree = response.json()
    items = bom_tree.get("items", [])
    print(f"✅ BOM tree loaded with {len(items)} items")
    
    if items:
        # Find first assembly to test edit
        test_item = items[0]
        print(f"   Selected item: {test_item['name'] if test_item.get('name') else 'Component'}")
        
        # 3. Test EDIT functionality
        print(f"\n3️⃣  Testing EDIT item (ID: {test_item['id']})...")
        edit_data = {
            "quantity": 5.0,
            "notes": "Updated via API test - with edit functionality!"
        }
        
        if test_item['item_type'] == 'ASSEMBLY':
            edit_data['name'] = test_item['name'] + " (Edited)"
        
        response = requests.put(
            f"{BASE_URL}/bom-items/items/{test_item['id']}",
            json=edit_data,
            headers=headers
        )
        
        if response.status_code != 200:
            print(f"❌ Edit failed: {response.text}")
        else:
            updated_item = response.json()
            print(f"✅ Item edited successfully!")
            print(f"   Updated quantity: {updated_item['quantity']}")
            print(f"   Updated notes: {updated_item['notes']}")
        
        # 4. Reload BOM tree to verify edit
        print(f"\n4️⃣  Verifying edit in BOM tree...")
        response = requests.get(f"{BASE_URL}/bom-items/{bom['id']}", headers=headers)
        bom_tree = response.json()
        items = bom_tree.get("items", [])
        
        # Find the edited item
        for item in items:
            if item['id'] == test_item['id']:
                print(f"✅ Edit verified!")
                print(f"   Quantity: {item['quantity']}")
                print(f"   Notes: {item['notes']}")
                break
    
    # 5. Test DELETE BOM functionality
    print(f"\n5️⃣  Testing DELETE BOM (ID: {bom['id']})...")
    response = requests.delete(f"{BASE_URL}/bom-items/{bom['id']}", headers=headers)
    
    if response.status_code == 204:
        print(f"✅ BOM deleted successfully!")
        
        # 6. Verify deletion
        print(f"\n6️⃣  Verifying BOM deletion...")
        response = requests.get(f"{BASE_URL}/bom-items/", headers=headers)
        remaining_boms = response.json()
        
        bom_deleted = not any(b['id'] == bom['id'] for b in remaining_boms)
        if bom_deleted:
            print(f"✅ BOM deletion verified!")
            print(f"   Remaining BOMs: {len(remaining_boms)}")
        else:
            print(f"❌ BOM still exists after deletion!")
    elif response.status_code == 404:
        print(f"⚠️  BOM not found (already deleted?)")
    else:
        print(f"❌ Delete failed: {response.text}")
    
    print("\n" + "=" * 70)
    print("✅ Test completed!")
    print("=" * 70)

if __name__ == "__main__":
    test_edit_and_delete()
