import requests
import json

API = "http://localhost:8000/api"

# 1. Fetch leads
leads = requests.get(f"{API}/leads").json()
if not leads:
    print("No leads found")
    exit(1)
lead_id = leads[0]["id"]

# 2. Fetch BOMs
boms = requests.get(f"{API}/boms").json()
smp_bom = next((b for b in boms if b["id"].startswith("smp_")), None)
if not smp_bom:
    print("No simple BOM found")
    #exit(1)
    # Use smp_2 as a test if smp_not found
    smp_id = "smp_2"
else:
    smp_id = smp_bom["id"]

print(f"Using Lead ID: {lead_id} and BOM ID: {smp_id}")

# 3. Create Quotation
payload = {
    "leadId": lead_id,
    "items": [
        {
            "name": "Test Product",
            "description": "Created by test script",
            "quantity": 5,
            "price": 1500,
            "bom_id": smp_id
        }
    ],
    "tax": 18,
    "discount": 50,
    "validUntil": "2024-12-31",
    "notes": "Test creation"
}

try:
    r = requests.post(f"{API}/quotations", json=payload)
    print(f"Status Code: {r.status_code}")
    print(f"Response: {r.text}")
    if r.status_code == 200:
        print("SUCCESS: Quotation created with simple BOM ID!")
    else:
        print("FAILED to create quotation")
except Exception as e:
    print(f"Request failed: {e}")
