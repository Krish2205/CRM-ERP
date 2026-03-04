"""
Seed script to populate sample BOM data
Run this after starting the Flask app for the first time
"""
import requests
import json

API = "http://localhost:5000/api"

def seed_data():
    print("🌱 Seeding BOM data...")
    
    # 1. Create Raw Materials
    print("\n📦 Creating Raw Materials...")
    rm_pp_granules = create_material("RM-PP001", "PP Granules", "RM", "KG", 95.0)
    rm_masterbatch = create_material("RM-MB001", "Masterbatch", "RM", "KG", 150.0)
    rm_adhesive    = create_material("RM-LDPE01", "Adhesive / LDPE", "RM", "KG", 180.0)
    rm_thread      = create_material("RM-THREAD", "Stitching Thread", "RM", "KG", 320.0)
    
    # 2. Create Semi-Finished Goods
    print("\n🏭 Creating Semi-Finished Goods...")
    sf_pp_tape = create_material("SF-PPTAPE", "PP Tape", "SF", "KG", 0, scrap=3.0,
                                  image="https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=400")
    sf_woven_fabric = create_material("SF-WOVENFABRIC", "PP Woven Fabric - 70 GSM", "SF", "Meter", 0, scrap=1.5)
    sf_bopp_film = create_material("SF-BOPPFILM", "BOPP Film (Printed)", "SF", "Meter", 0, scrap=1.0)
    sf_laminated_fabric = create_material("SF-LAMFABRIC", "BOPP Laminated Fabric", "SF", "Meter", 0, scrap=2.0)
    
    # 3. Create Finished Good
    print("\n✅ Creating Finished Good...")
    fg_bag = create_material("FG-BAG-50KG", "BOPP Laminated Woven Bag - 50KG", "FG", "NOS", 0)
    
    # 4. Create BOMs (bottom-up: raw → SF → FG)
    print("\n🔧 Creating BOMs...")
    
    # BOM for PP Tape (Level 3: uses RM)
    create_bom(
        sf_pp_tape["id"],
        output_qty=0.95,
        output_uom="KG",
        process_scrap_notes="2-3% edge trim, startup loss (extrusion)",
        items=[
            {"componentId": rm_pp_granules["id"], "quantity": 0.93, "uom": "KG", "scrapPercent": 0},
            {"componentId": rm_masterbatch["id"], "quantity": 0.02, "uom": "KG", "scrapPercent": 0},
        ]
    )
    
    # BOM for Woven Fabric (Level 2: uses PP Tape)
    create_bom(
        sf_woven_fabric["id"],
        output_qty=1.0,
        output_uom="Meter",
        process_scrap_notes="Conversion: 1 Meter fabric ≈ 0.095 KG (depends on width & GSM)",
        items=[
            {"componentId": sf_pp_tape["id"], "quantity": 0.095, "uom": "KG", "scrapPercent": 3},
        ]
    )
    
    # BOM for Laminated Fabric (Level 1: uses Woven Fabric + BOPP Film + Adhesive)
    create_bom(
        sf_laminated_fabric["id"],
        output_qty=1.0,
        output_uom="Meter",
        items=[
            {"componentId": sf_woven_fabric["id"], "quantity": 1.02, "uom": "Meter", "scrapPercent": 1.5, "notes": "Base fabric"},
            {"componentId": sf_bopp_film["id"], "quantity": 1.02, "uom": "Meter", "scrapPercent": 1.0, "notes": "Same width"},
            {"componentId": rm_adhesive["id"], "quantity": 0.003, "uom": "KG", "scrapPercent": 0, "notes": "Lamination"},
        ]
    )
    
    # BOM for Finished Good Bag (Level 0: uses Laminated Fabric + Thread)
    create_bom(
        fg_bag["id"],
        output_qty=1.0,
        output_uom="NOS",
        items=[
            {"componentId": sf_laminated_fabric["id"], "quantity": 1.05, "uom": "Meter", "scrapPercent": 2, "notes": "Base material for bag body"},
            {"componentId": rm_thread["id"], "quantity": 0.002, "uom": "KG", "scrapPercent": 0},
        ]
    )
    
    # 5. Create UOM Conversions
    print("\n📏 Creating UOM Conversions...")
    create_uom_conversion("Meter", "KG", 0.095, "GSM × Width ÷ 1000")
    create_uom_conversion("NOS", "KG", 1.0, "Avg bag weight × Qty")
    create_uom_conversion("MT", "KG", 1000.0, "Metric Ton to Kilogram")
    
    # 6. Create Scrap Configs
    print("\n♻️ Creating Scrap Configurations...")
    create_scrap_config("Tape Scrap", "Extrusion", "By-product (recoverable)", recoverable=True, recovery_rate=90)
    create_scrap_config("Fabric Cut Waste", "Cutting", "Scrap warehouse", recoverable=False)
    create_scrap_config("BOPP Edge Trim", "Lamination", "Saleable scrap", saleable=True)
    
    print("\n✨ Database seeded successfully!")
    print(f"   - Created {len([rm_pp_granules, rm_masterbatch, rm_adhesive, rm_thread])} Raw Materials")
    print(f"   - Created {len([sf_pp_tape, sf_woven_fabric, sf_bopp_film, sf_laminated_fabric])} Semi-Finished Goods")
    print(f"   - Created 1 Finished Good")
    print(f"   - Created 5 BOMs (4 levels deep)")
    print(f"\n🎯 Open http://localhost:5173/finished-goods to view the BOM structure!")


def create_material(code, name, mat_type, uom, cost=0, scrap=0, image=None):
    data = {
        "code": code,
        "name": name,
        "materialType": mat_type,
        "baseUOM": uom,
        "standardCost": cost,
        "scrapPercent": scrap,
        "imageUrl": image,
    }
    r = requests.post(f"{API}/materials", json=data)
    if r.status_code == 200:
        result = r.json()
        print(f"  ✓ {code} - {name}")
        # Get the created material to return with ID
        materials = requests.get(f"{API}/materials").json()
        return next(m for m in materials if m["code"] == code)
    else:
        print(f"  ✗ Failed: {r.text}")
        return None


def create_bom(material_id, output_qty, output_uom, items, process_scrap_notes=""):
    data = {
        "materialId": material_id,
        "outputQty": output_qty,
        "outputUOM": output_uom,
        "processScrapNotes": process_scrap_notes,
        "items": items,
    }
    r = requests.post(f"{API}/bom", json=data)
    if r.status_code == 200:
        print(f"  ✓ BOM created for material ID {material_id}")
        return r.json()
    else:
        print(f"  ✗ BOM failed: {r.text}")
        return None


def create_uom_conversion(from_uom, to_uom, factor, formula):
    data = {
        "fromUOM": from_uom,
        "toUOM": to_uom,
        "conversionFactor": factor,
        "formula": formula,
    }
    r = requests.post(f"{API}/uom-conversions", json=data)
    if r.status_code == 200:
        print(f"  ✓ {from_uom} → {to_uom}: {formula}")
    else:
        print(f"  ✗ Failed: {r.text}")


def create_scrap_config(scrap_type, source, treatment, recoverable=False, saleable=False, recovery_rate=0):
    data = {
        "scrapType": scrap_type,
        "sourceProcess": source,
        "erpTreatment": treatment,
        "isRecoverable": recoverable,
        "isSaleable": saleable,
        "recoveryRate": recovery_rate,
    }
    r = requests.post(f"{API}/scrap-config", json=data)
    if r.status_code == 200:
        print(f"  ✓ {scrap_type} - {treatment}")
    else:
        print(f"  ✗ Failed: {r.text}")


if __name__ == "__main__":
    try:
        seed_data()
    except requests.exceptions.ConnectionError:
        print("❌ Error: Could not connect to Flask API.")
        print("   Make sure Flask is running on http://localhost:5000")
        print("   Run: python app.py")