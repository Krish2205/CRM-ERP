#!/usr/bin/env python
"""
Test: Add assembly under a component (assembly nesting)
"""
import requests
import json

BASE_URL = "http://localhost:8000/api/v1"
TIMEOUT = 10

def test_assembly_under_component():
    print("\n" + "="*80)
    print("TEST: ASSEMBLY UNDER COMPONENT".center(80))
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
        json={"finished_good_id": 3, "bom_name": "Assembly Under Component Test"},
        timeout=TIMEOUT
    )
    bom_id = bom_response.json()["id"]
    print(f"✅ BOM created (ID: {bom_id})\n")
    
    # Step 3: Add first assembly at root level
    print("Step 3: Adding Root Assembly...")
    assembly1_response = requests.post(
        f"{BASE_URL}/bom-items/{bom_id}/assemblies",
        headers=headers,
        json={
            "item_type": "ASSEMBLY",
            "name": "Root Assembly",
            "description": "First assembly at root",
            "quantity": 1.0,
            "parent_id": None
        },
        timeout=TIMEOUT
    )
    if assembly1_response.status_code == 201:
        assembly1_id = assembly1_response.json()["id"]
        print(f"✅ Root assembly added (ID: {assembly1_id})\n")
    else:
        print(f"❌ Failed to add root assembly: {assembly1_response.text}")
        return False
    
    # Step 4: Add component under assembly
    print("Step 4: Adding Component under Assembly...")
    component_response = requests.post(
        f"{BASE_URL}/bom-items/{bom_id}/components",
        headers=headers,
        json={
            "item_type": "COMPONENT",
            "material_id": 4,
            "quantity": 2.0,
            "parent_id": assembly1_id
        },
        timeout=TIMEOUT
    )
    if component_response.status_code == 201:
        component_id = component_response.json()["id"]
        print(f"✅ Component added under assembly (ID: {component_id})\n")
    else:
        print(f"❌ Failed to add component: {component_response.text}")
        return False
    
    # Step 5: Add ASSEMBLY under the component (NEW!)
    print("Step 5: Adding Assembly UNDER Component (NEW!)...")
    assembly2_response = requests.post(
        f"{BASE_URL}/bom-items/{bom_id}/assemblies",
        headers=headers,
        json={
            "item_type": "ASSEMBLY",
            "name": "Sub-Assembly Under Component",
            "description": "Assembly nested under a component",
            "quantity": 1.0,
            "parent_id": component_id  # <-- This is the key: parent_id is a component, not an assembly
        },
        timeout=TIMEOUT
    )
    if assembly2_response.status_code == 201:
        assembly2_id = assembly2_response.json()["id"]
        print(f"✅ Assembly added under Component (ID: {assembly2_id})\n")
    else:
        print(f"❌ Failed to add assembly under component: {assembly2_response.text}")
        print(f"Response: {assembly2_response.json()}")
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
    root_assembly = tree['items'][0]
    if root_assembly['item_type'] == 'ASSEMBLY' and root_assembly.get('children'):
        component = root_assembly['children'][0]
        if component['item_type'] == 'COMPONENT' and component.get('children'):
            nested_assembly = component['children'][0]
            if nested_assembly['item_type'] == 'ASSEMBLY':
                print("\n" + "="*80)
                print("✅ SUCCESS: ASSEMBLY UNDER COMPONENT WORKING CORRECTLY!")
                print("="*80)
                print("\nStructure verified:")
                print(f"  ✓ Assembly '{root_assembly['name']}' (root)")
                print(f"    └─ Component '{component['material_code']}' (under assembly)")
                print(f"      └─ Assembly '{nested_assembly['name']}' (NESTED! NEW)")
                print("\nYou can now add assemblies under components in the frontend!")
                return True
    
    print("\n❌ BOM structure doesn't show assembly under component")
    return False

if __name__ == "__main__":
    success = test_assembly_under_component()
    exit(0 if success else 1)
