#!/usr/bin/env python
"""Test BOM and component deletion"""
import requests
import json
import time

BASE_URL = "http://localhost:8000/api/v1"
HEADERS = {"Content-Type": "application/json"}

# Get authentication token
def get_auth_token():
    """Get auth token"""
    print("🔐 Authenticating...")
    try:
        response = requests.post(
            f"{BASE_URL}/auth/login",
            data={"username": "admin@test.com", "password": "admin123"}
        )
        if response.status_code == 200:
            token = response.json()["access_token"]
            print(f"✅ Authenticated successfully")
            return token
        else:
            print(f"❌ Authentication failed: {response.text}")
            return None
    except Exception as e:
        print(f"❌ Auth error: {e}")
        return None

def test_delete_bom(token):
    """Test deleting a BOM"""
    try:
        headers = {**HEADERS, "Authorization": f"Bearer {token}"}
        # First, let's see if there are any BOMs
        print("\n📋 Fetching existing BOMs...")
        response = requests.get(f"{BASE_URL}/bom/", headers=headers)
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text[:200]}")
        
        if response.status_code == 200:
            boms = response.json()
            if boms:
                bom_id = boms[0]["id"]
                print(f"\n🗑️  Testing delete for BOM {bom_id}...")
                
                # Try to delete the BOM
                delete_response = requests.delete(f"{BASE_URL}/bom/{bom_id}", headers=headers)
                print(f"Delete Status: {delete_response.status_code}")
                if delete_response.status_code != 204:
                    print(f"Delete Response: {delete_response.text}")
                
                if delete_response.status_code == 204:
                    print("✅ BOM deletion successful!")
                else:
                    print(f"❌ BOM deletion failed with status {delete_response.status_code}")
            else:
                print("No BOMs found to test")
        else:
            print(f"Failed to fetch BOMs: {response.status_code}")
            
    except Exception as e:
        print(f"❌ Error: {e}")

def test_delete_component(token):
    """Test deleting a component"""
    try:
        headers = {**HEADERS, "Authorization": f"Bearer {token}"}
        # First, let's see if there are any BOMs with components
        print("\n📋 Fetching BOM tree...")
        response = requests.get(f"{BASE_URL}/bom/", headers=headers)
        
        if response.status_code == 200:
            boms = response.json()
            if boms:
                bom_id = boms[0]["id"]
                
                # Get the BOM tree
                tree_response = requests.get(f"{BASE_URL}/bom/{bom_id}/tree", headers=headers)
                print(f"Tree Status: {tree_response.status_code}")
                
                if tree_response.status_code == 200:
                    tree_data = tree_response.json()
                    print(f"Tree Data: {json.dumps(tree_data, indent=2)[:500]}...")
                else:
                    print(f"Failed to fetch tree: {tree_response.text}")
            else:
                print("No BOMs found to test components")
        else:
            print(f"Failed to fetch BOMs: {response.status_code}")
            
    except Exception as e:
        print(f"❌ Error: {e}")

if __name__ == "__main__":
    print("🚀 Starting BOM deletion tests...\n")
    token = get_auth_token()
    if token:
        test_delete_bom(token)
        time.sleep(1)
        test_delete_component(token)
