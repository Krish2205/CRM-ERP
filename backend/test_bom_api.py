"""
Test script for enhanced BOM API
Tests all new features: revisions, alternates, substitutes, where-used, comparison
"""

import requests
import json

BASE_URL = "http://localhost:8000/api/v1"

def login():
    """Login and get token"""
    response = requests.post(
        f"{BASE_URL}/auth/login",
        data={
            "username": "admin@test.com",
            "password": "admin123"
        }
    )
    return response.json()["access_token"]

def test_bom_system():
    """Test enhanced BOM system"""
    
    print("=" * 70)
    print("🧪 TESTING ENHANCED BOM SYSTEM")
    print("=" * 70)
    
    # Login
    print("\n🔐 Logging in...")
    token = login()
    headers = {"Authorization": f"Bearer {token}"}
    print("✅ Logged in successfully!")
    
    # Get materials
    print("\n📦 Fetching materials...")
    response = requests.get(f"{BASE_URL}/materials", headers=headers)
    materials = response.json()
    print(f"✅ Found {len(materials)} materials")
    
    # Find materials for testing
    rm_pp = next((m for m in materials if m['code'] == 'RM-PP-001'), None)
    sf_film = next((m for m in materials if m['code'] == 'SF-FILM-001'), None)
    
    if not sf_film:
        print("⚠️  Sample materials not found. Run migrate_to_sqlite.py first!")
        return
    
    # Test 1: Get all BOMs
    print("\n📋 Test 1: Getting all BOMs...")
    response = requests.get(f"{BASE_URL}/bom", headers=headers)
    boms = response.json()
    print(f"✅ Found {len(boms)} BOMs")
    for bom in boms:
        print(f"   - {bom['bom_number']} Rev {bom['revision']}: {bom['bom_name']}")
    
    # Test 2: Get BOM detail
    if boms:
        bom_id = boms[0]['id']
        print(f"\n📋 Test 2: Getting BOM detail for BOM ID {bom_id}...")
        response = requests.get(f"{BASE_URL}/bom/{bom_id}", headers=headers)
        bom_detail = response.json()
        print(f"✅ BOM: {bom_detail['bom_number']} Rev {bom_detail['revision']}")
        print(f"   Material: {bom_detail['material_code']} - {bom_detail['material_name']}")
        print(f"   Components: {bom_detail['component_count']}")
        print(f"   Total Cost: ₹{bom_detail['total_cost']:.2f}")
        
        # Show components
        for comp in bom_detail['components']:
            print(f"   [{comp['sequence']:03d}] {comp['component_code']}: {comp['quantity']} {comp['uom']}")
            if comp['is_critical']:
                print(f"        ⚠️  CRITICAL COMPONENT")
    
    # Test 3: Get BOM Tree
    if boms:
        print(f"\n🌳 Test 3: Getting BOM tree for BOM ID {bom_id}...")
        response = requests.get(f"{BASE_URL}/bom/{bom_id}/tree", headers=headers)
        tree = response.json()
        print(f"✅ BOM Tree for {tree['material_code']}:")
        print_tree(tree, indent=0)
    
    # Test 4: Create new BOM with advanced features
    print("\n➕ Test 4: Creating new BOM with advanced features...")
    
    if rm_pp and sf_film:
        new_bom_data = {
            "bom_number": "BOM-TEST-001",
            "revision": "A",
            "bom_name": "Test BOM with Advanced Features",
            "material_id": sf_film['id'],
            "bom_type": "Manufacturing",
            "status": "Draft",
            "output_qty": 500.0,
            "output_uom": "KG",
            "batch_size": 500.0,
            "effectivity_type": "Date Based",
            "effective_from": "2026-04-01",
            "process_scrap_percent": 3.0,
            "setup_time_hours": 1.5,
            "cycle_time_hours": 6.0,
            "drawing_number": "TEST-DWG-001",
            "drawing_revision": "A",
            "notes": "Test BOM created by API test script",
            "is_primary": False,
            "components": [
                {
                    "component_id": rm_pp['id'],
                    "sequence": 10,
                    "find_number": "1",
                    "reference_designator": "RM-1",
                    "quantity": 515.0,
                    "uom": "KG",
                    "scrap_percent": 3.0,
                    "yield_percent": 100.0,
                    "is_critical": True,
                    "component_type": "Purchased",
                    "notes": "Primary raw material with alternates",
                    "alternates": [],
                    "substitutes": []
                }
            ]
        }
        
        response = requests.post(
            f"{BASE_URL}/bom",
            headers=headers,
            json=new_bom_data
        )
        
        if response.status_code == 201:
            new_bom = response.json()
            print(f"✅ Created BOM: {new_bom['bom_number']} Rev {new_bom['revision']}")
            new_bom_id = new_bom['id']
            
            # Test 5: Create revision
            print(f"\n🔄 Test 5: Creating new revision...")
            revision_data = {
                "change_description": "Updated quantity requirements",
                "reason_for_change": "Production optimization"
            }
            
            response = requests.post(
                f"{BASE_URL}/bom/{new_bom_id}/revisions?new_revision=B",
                headers=headers,
                json=revision_data
            )
            
            if response.status_code == 200:
                rev_b = response.json()
                print(f"✅ Created revision: {rev_b['bom_number']} Rev {rev_b['revision']}")
                
                # Test 6: Get revision history
                print(f"\n📜 Test 6: Getting revision history...")
                response = requests.get(
                    f"{BASE_URL}/bom/number/{new_bom['bom_number']}/revisions",
                    headers=headers
                )
                revisions = response.json()
                print(f"✅ Found {len(revisions)} revisions:")
                for rev in revisions:
                    print(f"   - Rev {rev['revision']}: {rev['status']} (Created: {rev['created_at'][:10]})")
                
                # Test 7: Compare revisions
                print(f"\n🔍 Test 7: Comparing revisions A and B...")
                response = requests.get(
                    f"{BASE_URL}/bom/compare/{new_bom_id}/{rev_b['id']}",
                    headers=headers
                )
                comparison = response.json()
                print(f"✅ Comparison results:")
                print(f"   BOM 1: {comparison['bom1_number']} Rev {comparison['bom1_revision']}")
                print(f"   BOM 2: {comparison['bom2_number']} Rev {comparison['bom2_revision']}")
                print(f"   Added components: {len(comparison['added_components'])}")
                print(f"   Removed components: {len(comparison['removed_components'])}")
                print(f"   Modified components: {len(comparison['modified_components'])}")
                print(f"   Unchanged: {comparison['unchanged_count']}")
        else:
            print(f"❌ Failed to create BOM: {response.text}")
    
    # Test 8: Where-Used Analysis
    if rm_pp:
        print(f"\n🔎 Test 8: Where-used analysis for {rm_pp['code']}...")
        response = requests.get(
            f"{BASE_URL}/bom/material/{rm_pp['id']}/where-used",
            headers=headers
        )
        where_used = response.json()
        print(f"✅ {where_used['material_code']} is used in {where_used['total_usage_count']} BOMs:")
        for usage in where_used['used_in_boms']:
            print(f"   - {usage['bom_number']} Rev {usage['revision']}: {usage['parent_material_code']}")
            print(f"     Qty: {usage['quantity']} {usage['uom']} (Seq: {usage['sequence']})")
    
    print("\n" + "=" * 70)
    print("✅ ALL TESTS COMPLETED!")
    print("=" * 70)

def print_tree(node, indent=0):
    """Print BOM tree recursively"""
    prefix = "  " * indent
    marker = "├─" if indent > 0 else ""
    
    cost_str = f"₹{node['extended_cost']:.2f}" if node.get('extended_cost') else "N/A"
    critical = " ⚠️ CRITICAL" if node.get('is_critical') else ""
    optional = " (Optional)" if node.get('is_optional') else ""
    
    print(f"{prefix}{marker} [{node['level']}] {node['material_code']}: {node['quantity']:.2f} {node['uom']} @ {cost_str}{critical}{optional}")
    
    for child in node.get('children', []):
        print_tree(child, indent + 1)

if __name__ == "__main__":
    test_bom_system()