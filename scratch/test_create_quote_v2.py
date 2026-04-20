import requests
import json
import sqlite3

# First, ensure a lead exists
db_path = r'backend/bopp_erp.db'
conn = sqlite3.connect(db_path)
cursor = conn.cursor()
cursor.execute("INSERT OR IGNORE INTO leads (id, name, lead_status) VALUES (1, 'TEST LEAD', 'New')")
conn.commit()
conn.close()

API = "http://localhost:8000/api"

print("Attempting to create quotation via API...")
payload = {
    "leadId": 1,
    "tax": 18,
    "discount": 0,
    "items": [
        {
            "name": "Test Item",
            "description": "API Test",
            "quantity": 1,
            "price": 100,
            "bom_id": "hdr_1"
        }
    ]
}

try:
    r = requests.post(f"{API}/quotations", json=payload)
    print(f"Status Code: {r.status_code}")
    print(f"Response: {r.text}")
except Exception as e:
    print(f"Request failed: {e}")
