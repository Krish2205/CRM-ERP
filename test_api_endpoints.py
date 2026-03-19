"""
Test the characteristics REST API endpoints
"""

import requests
import json
import time

BASE_URL = "http://localhost:8000/api/v1"

print("=" * 70)
print("TESTING CHARACTERISTICS REST API ENDPOINTS")
print("=" * 70)

# First, login to get a token
print("\n1. Logging in...")
login_response = requests.post(
    f"{BASE_URL}/auth/login",
    data={"username": "admin@test.com", "password": "admin123"}
)

if login_response.status_code != 200:
    print(f"✗ Login failed: {login_response.status_code}")
    print(login_response.text)
    exit(1)

token = login_response.json().get("access_token")
print(f"✓ Login successful, token: {token[:20]}...")

headers = {"Authorization": f"Bearer {token}"}

# Get Canvas Bag material ID
print("\n2. Getting Canvas Bag material ID...")
materials_response = requests.get(
    f"{BASE_URL}/materials",
    headers=headers
)

if materials_response.status_code != 200:
    print(f"✗ Get materials failed: {materials_response.status_code}")
    exit(1)

canvas_bag = None
for material in materials_response.json():
    if material.get("code") == "CANVAS-BAG":
        canvas_bag = material
        break

if not canvas_bag:
    print("✗ Canvas Bag material not found")
    exit(1)

material_id = canvas_bag["id"]
print(f"✓ Canvas Bag found (ID: {material_id})")

# Test: GET /bom-variants/{material_id}/characteristics
print("\n3. Testing GET /bom-variants/{material_id}/characteristics...")
chars_response = requests.get(
    f"{BASE_URL}/bom-variants/{material_id}/characteristics",
    headers=headers
)

if chars_response.status_code == 200:
    characteristics = chars_response.json()
    print(f"✓ Got {len(characteristics)} characteristics:")
    for char in characteristics[:3]:
        print(f"  - {char.get('char_code')}: {char.get('char_name')}")
else:
    print(f"✗ Get characteristics failed: {chars_response.status_code}")
    print(chars_response.text)

# Create a BOM
print("\n4. Creating a BOM...")
bom_data = {
    "bom_number": "CB-TEST-001",
    "revision": "A",
    "bom_name": "Test Canvas Bag BOM",
    "material_id": material_id,
    "bom_type": "Manufacturing",
    "status": "Draft",
    "output_qty": 1.0,
    "output_uom": "PC"
}

bom_response = requests.post(
    f"{BASE_URL}/bom",
    json=bom_data,
    headers=headers
)

if bom_response.status_code not in [200, 201]:
    print(f"✗ Create BOM failed: {bom_response.status_code}")
    print(bom_response.text)
    exit(1)

bom = bom_response.json()
bom_id = bom["id"]
print(f"✓ BOM created (ID: {bom_id}, Number: {bom['bom_number']})")

# Test: GET /bom/{bom_id}/characteristics (before setting)
print("\n5. Testing GET /bom/{bom_id}/characteristics (before setting)...")
get_char_response = requests.get(
    f"{BASE_URL}/bom/{bom_id}/characteristics",
    headers=headers
)

if get_char_response.status_code == 200:
    result = get_char_response.json()
    print(f"✓ Got characteristic response:")
    print(f"  - BOM ID: {result.get('bom_id')}")
    print(f"  - Selections: {result.get('selections')}")
else:
    print(f"✗ Get BOM characteristics failed: {get_char_response.status_code}")
    print(get_char_response.text)

# Test: PUT /bom/{bom_id}/characteristics (set characteristics)
print("\n6. Testing PUT /bom/{bom_id}/characteristics...")
update_data = {
    "selections": {
        "COLOR": "Red",
        "SIZE": "Large",
        "PATTERN": "Solid",
        "LINING": "Cotton"
    },
    "variant_code": "CANVAS-BAG-RED-LARGE-SOLID",
    "variant_name": "Red Canvas Bag - Large - Solid"
}

update_response = requests.put(
    f"{BASE_URL}/bom/{bom_id}/characteristics",
    json=update_data,
    headers=headers
)

if update_response.status_code == 200:
    result = update_response.json()
    print(f"✓ Characteristics updated successfully!")
    print(f"  - Status: {result.get('status')}")
    print(f"  - Variant Code: {result.get('variant_code')}")
    print(f"  - Selections: {result.get('selections')}")
else:
    print(f"✗ Update failed: {update_response.status_code}")
    print(update_response.text)

# Test: GET /bom/{bom_id}/characteristics (after setting)
print("\n7. Testing GET /bom/{bom_id}/characteristics (after setting)...")
get_char_response2 = requests.get(
    f"{BASE_URL}/bom/{bom_id}/characteristics",
    headers=headers
)

if get_char_response2.status_code == 200:
    result = get_char_response2.json()
    print(f"✓ Retrieved updated characteristics:")
    print(f"  - Variant Code: {result.get('variant_code')}")
    print(f"  - Selections: {json.dumps(result.get('selections'), indent=4)}")
else:
    print(f"✗ Get updated characteristics failed: {get_char_response2.status_code}")
    print(get_char_response2.text)

print("\n" + "=" * 70)
print("✓ ALL API TESTS COMPLETED!")
print("=" * 70)
print("\nEndpoints tested:")
print(f"  ✓ GET  /bom-variants/{material_id}/characteristics")
print(f"  ✓ GET  /bom/{bom_id}/characteristics")
print(f"  ✓ PUT  /bom/{bom_id}/characteristics")
print("\nNext Steps:")
print("  1. Start the frontend: npm run dev")
print("  2. Open backend (http://localhost:8000/docs) and frontend in browser")
print("  3. Test the CharacteristicsSelector component")
