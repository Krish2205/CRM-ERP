import requests
import json

BASE_URL = "http://localhost:8000/api/v1"

# Create materials
materials = [
    {
        "code": "RM-PP001",
        "name": "PP Homopolymer",
        "material_type": "RM",
        "category": "Polymers",
        "base_uom": "KG",
        "standard_cost": 92.50,
        "scrap_percent": 0.0,
        "lead_time_days": 7
    },
    {
        "code": "FG-FILM-001",
        "name": "BOPP Film 25 Micron",
        "material_type": "FG",
        "category": "Films",
        "base_uom": "KG",
        "standard_cost": 150.00,
        "scrap_percent": 0.0,
        "lead_time_days": 0
    }
]

for material in materials:
    response = requests.post(f"{BASE_URL}/materials", json=material)
    if response.status_code == 200:
        print(f"✓ Created: {material['code']}")
    else:
        print(f"✗ Failed: {material['code']} - {response.text}")