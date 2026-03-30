#!/usr/bin/env python3
"""Test BOM delete functionality with fresh database"""

import requests
import json
from datetime import datetime

# API Base URL
BASE_URL = "http://localhost:8000/api/v1"

# Test user credentials
EMAIL = "admin@test.com"
PASSWORD = "admin123"

def print_section(title):
    """Print a formatted section header"""
    print("\n" + "=" * 70)
    print(f"  {title}")
    print("=" * 70 + "\n")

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

def test_bom_delete():
    """Test BOM delete functionality"""
    token = get_auth_token()
    if not token:
        return False
    
    headers = {"Authorization": f"Bearer {token}"}
    
    print_section("BOM DELETE FUNCTIONALITY TEST")
    
    # 1. Get list of finished goods
    print("1️⃣  Getting finished goods...")
    response = requests.get(f"{BASE_URL}/materials?material_type=FG", headers=headers)
    if response.status_code != 200:
        print(f"❌ Failed: {response.text}")
        return False
    
    finished_goods = response.json()
    if not finished_goods:
        print("⚠️  No finished goods found. Creating test data...")
        print("   (You should create at least one material with type 'FG')")
        return False
    
    fg = finished_goods[0]
    print(f"✅ Found FG: {fg['code']} - {fg['name']}")
    
    # 2. Create test BOMs
    print(f"\n2️⃣  Creating test BOMs...")
    test_boms = []
    
    for i in range(3):
        bom_data = {
            "finished_good_id": fg['id'],
            "bom_name": f"Test BOM {i+1} - {datetime.now().strftime('%H:%M:%S')}"
        }
        
        response = requests.post(
            f"{BASE_URL}/bom-items/",
            json=bom_data,
            headers=headers
        )
        
        if response.status_code not in [200, 201]:
            print(f"❌ Failed to create BOM: {response.text}")
            return False
        
        bom = response.json()
        test_boms.append(bom)
        print(f"   ✅ Created BOM {i+1}: '{bom['bom_name']}' (ID: {bom['id']})")
    
    # 3. Verify BOMs exist
    print(f"\n3️⃣  Verifying BOMs exist...")
    response = requests.get(f"{BASE_URL}/bom-items/", headers=headers)
    all_boms = response.json()
    initial_count = len(all_boms)
    print(f"✅ Total BOMs: {initial_count}")
    
    # 4. Delete BOMs one by one
    print(f"\n4️⃣  Deleting BOMs...")
    
    deleted_count = 0
    for bom in test_boms:
        bom_id = bom['id']
        print(f"\n   Deleting BOM ID {bom_id}: '{bom['bom_name']}'...")
        
        response = requests.delete(
            f"{BASE_URL}/bom-items/{bom_id}",
            headers=headers
        )
        
        if response.status_code == 204:
            print(f"   ✅ DELETE successful (204 No Content)")
            deleted_count += 1
        elif response.status_code == 200:
            print(f"   ✅ DELETE successful (200 OK)")
            deleted_count += 1
        else:
            print(f"   ❌ DELETE failed: Status {response.status_code}")
            print(f"      Response: {response.text}")
    
    # 5. Verify deletion
    print(f"\n5️⃣  Verifying deletion...")
    response = requests.get(f"{BASE_URL}/bom-items/", headers=headers)
    final_boms = response.json()
    final_count = len(final_boms)
    
    print(f"   Before delete: {initial_count} BOMs")
    print(f"   After delete: {final_count} BOMs")
    print(f"   Deleted: {initial_count - final_count} BOMs")
    
    if initial_count - final_count == deleted_count:
        print(f"\n✅ Deletion verified successfully!")
        return True
    else:
        print(f"\n⚠️  Discrepancy: Attempted {deleted_count} deletes but {initial_count - final_count} removed")
        return False

def main():
    """Main test runner"""
    try:
        success = test_bom_delete()
        
        print("\n" + "=" * 70)
        if success:
            print("✅ ALL TESTS PASSED")
        else:
            print("❌ TESTS FAILED")
        print("=" * 70 + "\n")
        
        return 0 if success else 1
        
    except Exception as e:
        print(f"\n❌ Test error: {e}")
        import traceback
        traceback.print_exc()
        return 1

if __name__ == "__main__":
    exit(main())
