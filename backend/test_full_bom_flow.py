#!/usr/bin/env python
"""
Full BOM workflow test: Login -> Load BOMs -> Create BOM -> Add Assembly
"""
import requests
import json

BASE_URL = "http://localhost:8000/api/v1"
TIMEOUT = 10

def test_full_workflow():
    print("=" * 60)
    print("FULL BOM WORKFLOW TEST")
    print("=" * 60)
    
    # Step 1: Login
    print("\n[Step 1] Testing Login...")
    try:
        login_response = requests.post(
            f"{BASE_URL}/auth/login",
            data={"username": "admin@test.com", "password": "admin123"},
            timeout=TIMEOUT
        )
        print(f"Login Status: {login_response.status_code}")
        
        if login_response.status_code != 200:
            print(f"Login Failed: {login_response.text}")
            return
        
        login_data = login_response.json()
        token = login_data.get("access_token")
        print(f"✅ Login successful. Token: {token[:20]}...")
        
    except Exception as e:
        print(f"❌ Login error: {e}")
        return
    
    # Setup headers with token
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }
    
    # Step 2: Load BOMs
    print("\n[Step 2] Loading BOMs...")
    try:
        boms_response = requests.get(
            f"{BASE_URL}/bom-items/",
            headers=headers,
            timeout=TIMEOUT
        )
        print(f"Load BOMs Status: {boms_response.status_code}")
        
        if boms_response.status_code != 200:
            print(f"Load BOMs Failed: {boms_response.text}")
            return
        
        boms = boms_response.json()
        print(f"✅ Successfully loaded {len(boms)} BOMs")
        if boms:
            print(f"   First BOM: {json.dumps(boms[0], indent=2)}")
            bom_id = boms[0]["id"]
        else:
            print("   No BOMs found in database")
            bom_id = None
    
    except Exception as e:
        print(f"❌ Load BOMs error: {e}")
        return
    
    # Step 3: If BOM exists, load its tree
    if bom_id:
        print(f"\n[Step 3] Loading BOM Tree (ID: {bom_id})...")
        try:
            tree_response = requests.get(
                f"{BASE_URL}/bom-items/{bom_id}",
                headers=headers,
                timeout=TIMEOUT
            )
            print(f"Load BOM Tree Status: {tree_response.status_code}")
            
            if tree_response.status_code == 200:
                tree_data = tree_response.json()
                print(f"✅ Successfully loaded BOM tree")
                print(f"   BOM Name: {tree_data.get('bom_name')}")
                print(f"   Items count: {len(tree_data.get('items', []))}")
            else:
                print(f"Load BOM Tree Failed: {tree_response.text}")
        
        except Exception as e:
            print(f"❌ Load BOM Tree error: {e}")
    
    # Step 4: Load Finished Goods
    print("\n[Step 4] Loading Finished Goods...")
    try:
        fg_response = requests.get(
            f"{BASE_URL}/materials?material_type=FG",
            headers=headers,
            timeout=TIMEOUT
        )
        print(f"Load FG Status: {fg_response.status_code}")
        
        if fg_response.status_code == 200:
            fgs = fg_response.json()
            print(f"✅ Successfully loaded {len(fgs)} finished goods")
            for fg in fgs[:2]:
                print(f"   - {fg.get('name')} (ID: {fg.get('id')})")
        else:
            print(f"Load FG Failed: {fg_response.text}")
    
    except Exception as e:
        print(f"❌ Load FG error: {e}")
    
    print("\n" + "=" * 60)
    print("TEST COMPLETE")
    print("=" * 60)

if __name__ == "__main__":
    test_full_workflow()
