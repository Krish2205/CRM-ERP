#!/usr/bin/env python
"""
Test: Add component under a component (nested components)
"""
import requests
import json

BASE_URL = "http://localhost:8000/api/v1"
TIMEOUT = 10

def test_nested_components():
    print("\n" + "="*80)
    print("TEST: NESTED COMPONENTS (Component Under Component)".center(80))
    print("="*80 + "\n")
    
    # Step 1: Login
    print("Step 1: Login...")
    login_response = requests.post(
        f"{BASE_URL}/auth/login",
        data={"username": "admin@test.com", "password": "admin123"},
        timeout=TIMEOUT
    )
    token = login_response.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    print("✅ Logged in\n")
    
    # Step 2: Create a new BOM
    print("Step 2: Creating BOM...")
    bom_response = requests.post(
        f"{BASE_URL}/bom-items/",
        headers=headers,
        json={"finished_good_id": 3, "bom_name": "Nested Components Test"},
        timeout=TIMEOUT
    )
    bom_id = bom_response.json()["id"]
    print(f"✅ BOM created (ID: {bom_id})\n")
    
    # Step 3: Add first assembly
    print("Step 3: Adding Assembly (Parent)...")
    assembly_response = requests.post(
        f"{BASE_URL}/bom-items/{bom_id}/assemblies",
        headers=headers,
        json={
            "item_type": "ASSEMBLY",
            "name": "Main Assembly",
            "description": "Parent assembly for testing",
            "quantity": 1.0,
            "parent_id": None
        },
        timeout=TIMEOUT
    )
    if assembly_response.status_code == 201:
        assembly_id = assembly_response.json()["id"]
        print(f"✅ Assembly added (ID: {assembly_id})\n")
    else:
        print(f"❌ Failed to add assembly: {assembly_response.text}")
        return False
    
    # Step 4: Add first component under assembly
    print("Step 4: Adding Component under Assembly...")
    component1_response = requests.post(
        f"{BASE_URL}/bom-items/{bom_id}/components",
        headers=headers,
        json={
            "item_type": "COMPONENT",
            "material_id": 4,
            "quantity": 2.0,
            "parent_id": assembly_id
        },
        timeout=TIMEOUT
    )
    if component1_response.status_code == 201:
        component1_id = component1_response.json()["id"]
        print(f"✅ Component 1 added under assembly (ID: {component1_id})\n")
    else:
        print(f"❌ Failed to add component: {component1_response.text}")
        return False
    
    # Step 5: Add second component UNDER the first component (nested!)
    print("Step 5: Adding Component under Component (NESTED)...")
    component2_response = requests.post(
        f"{BASE_URL}/bom-items/{bom_id}/components",
        headers=headers,
        json={
            "item_type": "COMPONENT",
            "material_id": 5,
            "quantity": 3.0,
            "parent_id": component1_id  # <-- This is the key: parent_id is a component, not an assembly
        },
        timeout=TIMEOUT
    )
    if component2_response.status_code == 201:
        component2_id = component2_response.json()["id"]
        print(f"✅ Component 2 added under Component 1 (ID: {component2_id})\n")
    else:
        print(f"❌ Failed to add nested component: {component2_response.text}")
        print(f"Response: {component2_response.json()}")
        return False
    
    # Step 6: Load BOM tree and verify structure
    print("Step 6: Verifying BOM tree structure...")
    tree_response = requests.get(
        f"{BASE_URL}/bom-items/{bom_id}",
        headers=headers,
        timeout=TIMEOUT
    )
    tree = tree_response.json()
    
    def print_tree(items, level=0):
        for item in items:
            indent = "  " * level
            item_type = item.get('item_type')
            if item_type == 'ASSEMBLY':
                print(f"{indent}├─ [ASSEMBLY] {item.get('name')} (qty: {item.get('quantity')})")
            else:
                print(f"{indent}├─ [COMPONENT] {item.get('material_code')} - {item.get('material_name')} (qty: {item.get('quantity')})")
            if item.get('children'):
                print_tree(item['children'], level + 1)
    
    print("\nBOM Structure:")
    print_tree(tree.get('items', []))
    
    # Verify nested structure
    assembly = tree['items'][0]
    if assembly['item_type'] == 'ASSEMBLY' and assembly.get('children'):
        component1 = assembly['children'][0]
        if component1['item_type'] == 'COMPONENT' and component1.get('children'):
            component2 = component1['children'][0]
            if component2['item_type'] == 'COMPONENT':
                print("\n" + "="*80)
                print("✅ SUCCESS: NESTED COMPONENTS WORKING CORRECTLY!")
                print("="*80)
                print("\nStructure verified:")
                print(f"  ✓ Assembly '{assembly['name']}' contains Component 1")
                print(f"  ✓ Component 1 contains Component 2 (NESTED)")
                print("\nYou can now add components under components in the frontend!")
                return True
    
    print("\n❌ BOM structure doesn't show nested components")
    return False

if __name__ == "__main__":
    success = test_nested_components()
    exit(0 if success else 1)
