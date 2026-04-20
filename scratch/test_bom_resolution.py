
import requests
import json

BASE_URL = "http://localhost:8000/api"

def test_resolve(bom_id, selections):
    print(f"\n--- Resolving BOM: {bom_id} with selections: {selections} ---")
    try:
        r = requests.post(f"{BASE_URL}/boms/resolve-components", json={
            "bom_id": bom_id,
            "selections": selections
        })
        if r.status_code == 200:
            data = r.json()
            print(f"Success! {len(data['components'])} components found.")
            if 'note' in data: print(f"Note: {data['note']}")
            for c in data['components']:
                print(f"  - {c['name']} (Qty: {c['quantity']})")
        else:
            print(f"Error: {r.status_code} - {r.text}")
    except Exception as e:
        print(f"Ex: {e}")

# Get all boms
r = requests.get(f"{BASE_URL}/boms")
boms = r.json()

for b in boms:
    bom_id = b['id']
    print(f"\n==========================================================")
    print(f"BOM: {bom_id} ({b['bom_name']})")
    print(f"==========================================================")
    
    # Get characteristics
    rc = requests.get(f"{BASE_URL}/boms/{bom_id}/class-characteristics")
    char_data = rc.json()
    print(f"Configurable: {char_data.get('is_configurable')}")
    chars = char_data.get('characteristics', [])
    for ch in chars:
        print(f"Characteristic: {ch['char_name']} ({ch['char_code']})")
        for v in ch['values']:
            print(f"  - Value: {v['value_description']} ({v['value_code']})")
            
    # Test resolve with NO selections
    test_resolve(bom_id, {})
    
    # Test with FIRST value of FIRST characteristic if available
    if chars:
        ch = chars[0]
        if ch['values']:
            val = ch['values'][0]
            test_resolve(bom_id, {ch['char_code']: val['value_code']})
